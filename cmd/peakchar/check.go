// "peakchar -check 175,777" reads finished characters against the rules of rules.go. It only reads.
package main

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	domainfeature "mcgame-server/internal/domain/statfeature"
)

func ownerOf(c *domainchar.Character) owner {
	return owner{level: c.Level, vip: c.HasActiveVIP(time.Now()), reborn: c.RebirthExp > 0}
}

func refuse(faults ...string) error {
	found := []error{}
	for _, fault := range faults {
		if fault != "" {
			found = append(found, errors.New(fault))
		}
	}
	return errors.Join(found...)
}

func (w *world) checkAll(ctx context.Context, ids string) error {
	var broken []error
	for _, text := range strings.Split(ids, ",") {
		id, err := strconv.ParseInt(strings.TrimSpace(text), 10, 64)
		if err != nil {
			return fmt.Errorf("character number %q: %w", text, err)
		}
		char, err := w.characters.FindByID(ctx, id)
		if err != nil {
			return err
		}
		faults, err := w.faultsOf(ctx, char)
		if err != nil {
			return fmt.Errorf("%s: %w", char.Name, err)
		}
		fmt.Printf("%d %s, level %d: %d faults\n", char.ID, char.Name, char.Level, len(faults))
		for _, fault := range faults {
			fmt.Println("  " + fault)
		}
		if len(faults) > 0 {
			broken = append(broken, fmt.Errorf("%s breaks %d rules", char.Name, len(faults)))
		}
	}
	return errors.Join(broken...)
}

func (w *world) faultsOf(ctx context.Context, char *domainchar.Character) ([]string, error) {
	who, faults := ownerOf(char), []string{}
	add := func(texts ...string) {
		for _, text := range texts {
			if text != "" {
				faults = append(faults, text)
			}
		}
	}
	if rank := classRankAt(char.Level); char.ClassRank > rank {
		add(fmt.Sprintf("class rank %d, level %d allows %d", char.ClassRank, char.Level, rank))
	}
	if most := w.awakeningAt(char.Level); char.AwakenLevel > most {
		add(fmt.Sprintf("awakening %d, level %d allows %d", char.AwakenLevel, char.Level, most))
	}
	learned, err := w.skills.GetAllSkills(ctx, char.ID)
	if err != nil {
		return nil, err
	}
	for _, one := range learned {
		if row := w.data.GetSkill(one.SkillID); row != nil {
			add(who.skillFault(row))
		}
	}
	worn, err := w.itemRepo.FindEquipped(ctx, char.ID)
	if err != nil {
		return nil, err
	}
	for _, it := range worn {
		if tpl := w.items.GetEquipmentTemplate(it.TemplateID); tpl != nil {
			add(who.gearFaults(it, tpl)...)
		}
	}
	states, err := w.features.ListCharacterFeatureStates(ctx, char.ID)
	if err != nil {
		return nil, err
	}
	for _, one := range states {
		if len(one.State) == 0 {
			continue
		}
		add(who.featureFault(one.FeatureKey))
		if one.FeatureKey == domainfeature.FeatureMedal {
			add(w.medalFaults(one.State, char.Level)...)
		}
	}
	return faults, w.petFaultsOf(ctx, char.ID, who, add)
}

func (w *world) petFaultsOf(ctx context.Context, charID int64, who owner, add func(...string)) error {
	pets, err := w.petRepo.FindByCharacterID(ctx, charID)
	if err != nil {
		return err
	}
	for _, p := range pets {
		tpl := w.data.GetCreature(p.TemplateID)
		if tpl == nil {
			continue
		}
		add(who.petFaults(p, tpl)...)
		for place := 1; place <= domainpet.TotalPetEquipmentSlots; place++ {
			if p.EquipmentItemID(place) <= 0 {
				continue
			}
			it, err := w.itemRepo.FindByID(ctx, p.EquipmentItemID(place))
			if err != nil {
				return fmt.Errorf("pet gear %d: %w", p.EquipmentItemID(place), err)
			}
			if gear := w.items.GetEquipmentTemplate(it.TemplateID); gear != nil {
				add(who.gearFaults(it, gear)...)
			}
		}
	}
	return nil
}

func (w *world) medalFaults(medals state, level int) []string {
	faults := []string{}
	check := func(value interface{}, key string) {
		one, _ := value.(map[string]interface{})
		id, _ := strconv.Atoi(fmt.Sprint(one[key]))
		if row := w.data.GetMedal(id); row != nil && int(row.Clevel) > level {
			faults = append(faults, fmt.Sprintf("medal %d %s needs level %d", id, row.Name, int(row.Clevel)))
		}
	}
	bag, _ := medals["bag"].(map[string]interface{})
	for _, one := range bag {
		check(one, "i")
	}
	check(medals["charBuff"], "t")
	check(medals["petBuff"], "t")
	return faults
}
