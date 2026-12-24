// The features that are measured one by one: every place of the saved rows that a feature of the game writes to.
package main

import (
	"context"
	"fmt"
	"strconv"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	domainfeature "mcgame-server/internal/domain/statfeature"
)

const (
	gearPlaces     = 12
	mainWeaponSlot = 14
	wingSlot       = 21
	bareStars      = 0
)

func setProps(value interface{}, keys ...string) func(*domainitem.Item) {
	return func(it *domainitem.Item) {
		for _, key := range keys {
			it.Properties[key] = value
		}
	}
}

func holes() []string {
	keys := []string{}
	for i := 1; i <= gearHoles; i++ {
		keys = append(keys, "t"+strconv.Itoa(i))
	}
	return keys
}

func (w *world) wornBetween(ctx context.Context, charID int64, kind domainitem.SlotType, first, last int) ([]*domainitem.Item, error) {
	all, err := w.itemRepo.FindByCharacterAndSlotType(ctx, charID, kind)
	if err != nil {
		return nil, err
	}
	worn := []*domainitem.Item{}
	for _, it := range all {
		if it.SlotIndex >= first && it.SlotIndex <= last {
			worn = append(worn, it)
		}
	}
	if len(worn) == 0 {
		return nil, fmt.Errorf("nothing worn in %d places %d to %d", kind, first, last)
	}
	return worn, nil
}

func (w *world) gearProbes(ctx context.Context, charID int64) ([]probe, error) {
	gear, err := w.wornBetween(ctx, charID, domainitem.SlotTypeEquipped, 0, gearPlaces-1)
	if err != nil {
		return nil, err
	}
	weapon, err := w.wornBetween(ctx, charID, domainitem.SlotTypeEquipped, mainWeaponSlot, mainWeaponSlot)
	if err != nil {
		return nil, err
	}
	subs, err := w.wornBetween(ctx, charID, domainitem.SlotTypeEquipped, mainWeaponSlot+1, wingSlot-1)
	if err != nil {
		return nil, err
	}
	wing, err := w.wornBetween(ctx, charID, domainitem.SlotTypeEquipped, wingSlot, wingSlot)
	if err != nil {
		return nil, err
	}
	petGear, err := w.wornBetween(ctx, charID, domainitem.SlotTypePetEquipped, 0, len(petSuit)-1)
	if err != nil {
		return nil, err
	}
	takeOff := func(it *domainitem.Item) { it.SlotType, it.SlotIndex = domainitem.SlotTypeBag, 100+it.SlotIndex }
	stars := func(it *domainitem.Item) { setStars(it, bareStars) }
	locked := setProps(0, "bindMainPropNum1", "bindMainPropNum2")
	list := []probe{
		w.itemProbe(ctx, "gear stars 0 (with shining set)", gear, stars),
		w.itemProbe(ctx, "shining set only (one piece 7 stars)", gear[:1], func(it *domainitem.Item) { setStars(it, 7) }),
		w.itemProbe(ctx, "maker set", gear[:1], setProps("other", "maker")),
		w.itemProbe(ctx, "gems", gear, setProps(0, holes()...)),
		w.itemProbe(ctx, "locked lines", gear, locked),
		w.itemProbe(ctx, "side lines", gear, setProps(0, "propNum1", "propNum2")),
		w.itemProbe(ctx, "sublimation", gear, setProps("", "flag")),
		w.itemProbe(ctx, "main magic weapon stars", weapon, stars),
		w.itemProbe(ctx, "main magic weapon", weapon, takeOff),
		w.itemProbe(ctx, "sub weapon stars", subs, stars),
		w.itemProbe(ctx, "sub weapon refining", subs, setProps("", "flag")),
		w.itemProbe(ctx, "wing stars", wing, stars),
		w.itemProbe(ctx, "wing feathers", wing, setProps(0, holes()...)),
		w.itemProbe(ctx, "wing", wing, takeOff),
		w.itemProbe(ctx, "pet gear stars", petGear, stars),
		w.itemProbe(ctx, "pet gear locked lines", petGear, locked),
		w.itemProbe(ctx, "pet gear sublimation", petGear, setProps("", "flag")),
		w.itemProbe(ctx, "pet stones", petGear, setProps(nil, "flag3")),
	}
	for _, it := range gear {
		name := fmt.Sprintf("piece %d %s", it.TemplateID, w.items.GetEquipmentTemplate(it.TemplateID).Name)
		list = append(list, w.itemProbe(ctx, name, []*domainitem.Item{it}, takeOff))
	}
	return list, nil
}

func (w *world) ownProbes(ctx context.Context, charID int64) ([]probe, error) {
	list := []probe{}
	for _, one := range []struct {
		name string
		edit func(*domainchar.Character)
	}{
		{"dress book", func(c *domainchar.Character) { c.DressInfo = "" }},
		{"pet guard", func(c *domainchar.Character) {
			c.PetGuardData = state{"lvData": state{}, "petData": state{}}
		}},
	} {
		step, err := w.charProbe(ctx, one.name, charID, one.edit)
		if err != nil {
			return nil, err
		}
		list = append(list, step)
	}
	list = append(list, probe{"awakening",
		func() error { return w.progress.UpsertCharacterAwakenProgression(ctx, charID, 0, 0, 0) },
		func() error { return w.progress.UpsertCharacterAwakenProgression(ctx, charID, peakAwakening, 0, 0) }})
	list = append(list, probe{"soul refining",
		func() error { return w.features.UpsertCharacterSoulProgression(ctx, charID, 0, 0) },
		func() error { return w.features.UpsertCharacterSoulProgression(ctx, charID, peakSoul, 0) }})
	_, book, err := w.activities.Get(ctx, charID, "imprint_book")
	if err != nil {
		return nil, err
	}
	putBook := func(content []byte) func() error {
		return func() error {
			version, _, err := w.activities.Get(ctx, charID, "imprint_book")
			if err != nil {
				return err
			}
			if saved, err := w.activities.Save(ctx, charID, "imprint_book", version, content); err != nil || !saved {
				return fmt.Errorf("imprint book not saved: %v", err)
			}
			return nil
		}
	}
	list = append(list, probe{"imprint", putBook([]byte("{}")), putBook(book)})
	learned, err := w.skills.GetAllSkills(ctx, charID)
	if err != nil {
		return nil, err
	}
	for _, entry := range learned {
		row := w.data.GetSkill(entry.SkillID)
		if row == nil || int(row.Kind) != activeKinds {
			continue
		}
		list = append(list, probe{fmt.Sprintf("passive %d %s", entry.SkillID, row.Name),
			func() error { return w.skills.RevokeSkillBySID(ctx, charID, entry.SkillID) },
			func() error {
				_, err := w.skills.GrantSkillUnchecked(ctx, charID, entry.SkillID)
				return err
			}})
	}
	states, err := w.features.ListCharacterFeatureStates(ctx, charID)
	if err != nil {
		return nil, err
	}
	for _, kept := range states {
		put := func(content state) func() error {
			return func() error {
				return w.features.UpsertCharacterFeatureState(ctx, &domainfeature.CharacterFeatureState{CharacterID: charID, FeatureKey: kept.FeatureKey, State: content})
			}
		}
		list = append(list, probe{"feature " + kept.FeatureKey, put(state{}), put(kept.State)})
	}
	return list, nil
}

func (w *world) petProbes(ctx context.Context, charID int64) ([]probe, error) {
	pet, err := w.battlePet(ctx, charID)
	if err != nil {
		return nil, err
	}
	list := []probe{
		w.petProbe(ctx, "pet stars", pet.ID, func(p *domainpet.Pet) { p.UpgradeNum = 0 }),
		w.petProbe(ctx, "pet growth 2.5 to 1.5", pet.ID, func(p *domainpet.Pet) { p.GrowRate = 1.5 }),
		w.petProbe(ctx, "pet aptitude washing", pet.ID, func(p *domainpet.Pet) {
			for _, value := range []*int{&p.AptStrength, &p.AptAgility, &p.AptStamina, &p.AptIntelligence, &p.AptEnergy} {
				*value = int(float64(*value) / peakAptitude)
			}
		}),
		w.petProbe(ctx, "pet illusion", pet.ID, func(p *domainpet.Pet) { delete(p.Property, "illusion") }),
		w.petProbe(ctx, "pet feather stages", pet.ID, func(p *domainpet.Pet) { p.SetFeather(domainpet.FeatherStage{}) }),
	}
	for slot := 1; slot <= domainpet.TotalPetEquipmentSlots; slot++ {
		if pet.EquipmentItemID(slot) <= 0 {
			continue
		}
		list = append(list, w.petProbe(ctx, fmt.Sprintf("pet piece in place %d", slot), pet.ID, func(p *domainpet.Pet) { p.SetEquipmentItemID(slot, 0) }))
	}
	for slot := 1; slot <= domainpet.TotalPetSkillSlots; slot++ {
		skill := w.data.GetSkill(pet.SkillSlotValue(slot))
		if skill == nil {
			continue
		}
		list = append(list, w.petProbe(ctx, fmt.Sprintf("pet skill %d %s", int(skill.ID), skill.Name), pet.ID, func(p *domainpet.Pet) {
			p.Property["skill"+strconv.Itoa(slot)] = 0
		}))
	}
	souls, err := w.features.ListPetFeatureStates(ctx, pet.ID)
	if err != nil {
		return nil, err
	}
	for _, kept := range souls {
		list = append(list, w.petStateProbe(ctx, "pet feature "+kept.FeatureKey, pet.ID, kept))
	}
	return list, nil
}

func (w *world) probes(ctx context.Context, charID int64) ([]probe, error) {
	all := []probe{}
	for _, group := range []func(context.Context, int64) ([]probe, error){w.gearProbes, w.ownProbes, w.petProbes} {
		list, err := group(ctx, charID)
		if err != nil {
			return nil, err
		}
		all = append(all, list...)
	}
	return all, nil
}
