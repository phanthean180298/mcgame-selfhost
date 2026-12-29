// The battle pet of a peak character (orange growth 2.5, 12 stars, washed aptitude, all five illusions, last feather stage,
// full gear, stones, souls and books) and the 24 divine beasts that stand in the guard places. The battle pet is the holy beast.
// Stars are taken one by one with the best star pill, so the growth the pills add comes along (12 x 0.13 = 1.56).
// A guard spends its points on strength or intelligence, whichever aptitude is higher.
package main

import (
	"context"
	"fmt"
	"strconv"

	"mcgame-server/internal/application/item"
	"mcgame-server/internal/application/petstone"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata/models"
)

const (
	peakGrowth      = 2.5
	peakAptitude    = 1.2
	petLead         = 5
	guardKinds      = 7
	skillLevels     = 3
	guardBeastCount = 4
	guardsPerBeast  = 5
	bestStarPill    = 408
	aptitudeKinds   = 5
)

var (
	petSouls  = map[int]int{4: 100, 1: 50, 6: 200, 7: 250, 11: 300, 13: 450, 62: 880, 59: 840}
	petStones = map[int]int{1: 18, 2: 5, 3: 29, 4: 35, 5: 53, 6: 41}
	guardPets = [guardKinds]int{1677, 1675, 2222, 2274, 1422, 1419, 2146}
)

func (w *world) newPet(ctx context.Context, charID int64, creature, ownerLevel int) (*domainpet.Pet, error) {
	tpl := w.data.GetCreature(creature)
	if tpl == nil {
		return nil, fmt.Errorf("no creature %d", creature)
	}
	p := domainpet.NewPetFromCreature(charID, tpl)
	p.GrowRate = peakGrowth
	if err := w.giveStars(p); err != nil {
		return nil, err
	}
	for _, value := range []*int{&p.AptStrength, &p.AptAgility, &p.AptStamina, &p.AptIntelligence, &p.AptEnergy} {
		*value = int(float64(*value) * peakAptitude)
	}
	for p.Level < min(domainpet.MaxPetLevel, ownerLevel+petLead) {
		p.GainExperience(domainpet.LevelUpExperience(p.Level))
	}
	p.Experience = 0
	p.SetBinded(true)
	if err := refuse(owner{level: ownerLevel}.petFaults(p, tpl)...); err != nil {
		return nil, err
	}
	return p, w.petRepo.Save(ctx, p)
}

func (w *world) giveStars(p *domainpet.Pet) error {
	pill := w.data.GetItem(bestStarPill)
	if pill == nil || pill.ProplNum <= 0 {
		return fmt.Errorf("no star pill %d", bestStarPill)
	}
	p.ClearStars()
	for p.UpgradeNum < domainpet.MaxPetStars {
		p.StarResult(true, true, pill.ProplNum)
	}
	return nil
}

func giveIllusions(p *domainpet.Pet) {
	for kind := 1; kind <= aptitudeKinds; kind++ {
		if p.Illusion(kind) == 0 {
			p.DraftIllusion(kind, p.IllusionValue(kind, 1))
			p.TakeIllusion()
		}
	}
}

func spendGuardPoints(p *domainpet.Pet) {
	if p.AptIntelligence > p.AptStrength {
		p.AllocateAttributePoints(0, 0, 0, p.AttrPoints, 0)
		return
	}
	p.AllocateAttributePoints(p.AttrPoints, 0, 0, 0, 0)
}

func lastFeather() domainpet.FeatherStage {
	stage := domainpet.FeatherStage{}
	for stage.Round = 0; !stage.Last(); stage.Round++ {
		for stage.Stage = 0; stage.Stage < 20 && !stage.Last(); stage.Stage++ {
		}
		if stage.Last() {
			return stage
		}
	}
	return stage
}

func (w *world) givePets(ctx context.Context, char *domainchar.Character, p plan) error {
	pet, err := w.newPet(ctx, char.ID, p.pet.creature, p.level)
	if err != nil {
		return err
	}
	giveIllusions(pet)
	if p.pet.magic {
		pet.AllocateAttributePoints(0, 0, 0, pet.AttrPoints, 0)
	} else {
		pet.AllocateAttributePoints(pet.AttrPoints, 0, 0, 0, 0)
	}
	pet.SetFeather(lastFeather())
	for slot := 1; slot <= domainpet.TotalPetSkillSlots; slot++ {
		pet.Property["skill"+strconv.Itoa(slot)] = 0
	}
	pet.IsFollowing = true
	pet.SetClientState(int(domainpet.PetStateBattle))
	if err := w.petRepo.Save(ctx, pet); err != nil {
		return err
	}
	souls := state{}
	slot := 0
	for _, gem := range petSouls {
		slot++
		gem = w.leanSoul(gem, p)
		souls[strconv.Itoa(slot)] = state{"sid": gem}
	}
	if err := w.features.UpsertPetFeatureState(ctx, &domainfeature.PetFeatureState{PetID: pet.ID, FeatureKey: domainfeature.FeaturePetSoul, State: state{"data": souls}}); err != nil {
		return err
	}
	if err := w.dressPet(ctx, char, pet.ID, p); err != nil {
		return err
	}
	if err := w.teachPet(ctx, char.ID, pet.ID, p.pet); err != nil {
		return err
	}
	taught, err := w.petRepo.FindByID(ctx, pet.ID)
	if err != nil {
		return err
	}
	if _, err := w.giveBirthSkills(ctx, taught); err != nil {
		return err
	}
	return w.standGuard(ctx, char.ID, pet.ID, p.level)
}

func (w *world) dressPet(ctx context.Context, char *domainchar.Character, petID int64, p plan) error {
	pieces := petSuit
	if len(p.pet.suit) > 0 {
		pieces = p.pet.suit
	}
	for _, talisman := range p.pet.talisman {
		if talisman > 0 {
			pieces = append(pieces[:len(pieces):len(pieces)], talisman)
		}
	}
	for _, templateID := range pieces {
		it, err := w.newGear(ctx, char, templateID, func(it *domainitem.Item, tpl *models.EquiptTemplateTemplate) {
			bestRolls(it, tpl)
			setStars(it, gearStars)
			it.Properties["element"] = gearElement
			it.Properties["flag"] = item.Sublimation{Level: item.SublimeMaxLevel, Element: gearElement}.Flag()
			stones := map[int]domainitem.PetStone{}
			for place := petstone.MinInlaySlot; place <= petstone.MaxInlaySlot; place++ {
				stones[place] = domainitem.PetStone{StoneID: p.petStone(place)}
			}
			*it = *domainitem.WithPetStones(it, stones)
		})
		if err != nil {
			return err
		}
		if _, err := w.pets.EquipPetItem(ctx, char.ID, petID, it.ID); err != nil {
			return fmt.Errorf("pet gear %d: %w", templateID, err)
		}
	}
	return nil
}

func (w *world) teachPet(ctx context.Context, charID, petID int64, plan petPlan) error {
	slot := 0
	for _, bookID := range plan.books {
		book, err := w.items.AddItem(ctx, charID, bookID, domainitem.ItemTypeConsumable, 1)
		if err != nil {
			return err
		}
		if _, err := w.pets.LearnSkillFromBook(ctx, charID, petID, book.ID); err != nil {
			return fmt.Errorf("book %d: %w", bookID, err)
		}
		slot++
		for range skillLevels - 1 {
			raise, err := w.pets.PlanPetSkillUpgrade(ctx, charID, petID, slot)
			if err != nil {
				break
			}
			if _, err := w.pets.ApplyPetSkillUpgrade(ctx, slot, raise, false); err != nil {
				return err
			}
		}
	}
	if len(plan.byHand) == 0 {
		return nil
	}
	pet, err := w.petRepo.FindByID(ctx, petID)
	if err != nil {
		return err
	}
	for _, id := range plan.byHand {
		slot++
		pet.Property["skill"+strconv.Itoa(slot)] = id
	}
	return w.petRepo.Save(ctx, pet)
}

func (w *world) standGuard(ctx context.Context, charID, holyID int64, ownerLevel int) error {
	if _, err := w.pets.MovePetToPetGuardSid(ctx, charID, holyID, 0); err != nil {
		return fmt.Errorf("holy beast: %w", err)
	}
	places := []int{}
	for beast := 1; beast <= guardBeastCount; beast++ {
		places = append(places, beast)
		for i := 1; i <= guardsPerBeast; i++ {
			places = append(places, beast*10+i)
		}
	}
	for i, place := range places {
		guard, err := w.newPet(ctx, charID, guardPets[i%guardKinds], ownerLevel)
		if err != nil {
			return err
		}
		spendGuardPoints(guard)
		if err := w.petRepo.Save(ctx, guard); err != nil {
			return err
		}
		if _, err := w.pets.MovePetToPetGuardSid(ctx, charID, guard.ID, place); err != nil {
			return fmt.Errorf("guard %d: %w", place, err)
		}
		stored, err := w.petRepo.FindByID(ctx, guard.ID)
		if err != nil {
			return err
		}
		if _, err := w.giveBirthSkills(ctx, stored); err != nil {
			return err
		}
	}
	return nil
}
