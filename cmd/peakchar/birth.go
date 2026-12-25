// The skills a creature is born with, at their highest level, for the pets of the peak characters. They take the free
// slots. When a battle pet has none left they replace the two books that help it least: resistance to dizziness, then
// magic attack on a pet that lives by strength. "peakchar -birth" repairs the pets of characters that already exist.
package main

import (
	"context"
	"fmt"
	"slices"

	"mcgame-server/internal/application/pet"
	domainpet "mcgame-server/internal/domain/pet"
)

const freeSlotsAtBirth = 5

var spareSkills = []int{4727, 5538}

func (w *world) repairBirthSkills(ctx context.Context, p plan) error {
	owned, err := w.characters.FindByAccountID(ctx, p.account)
	if err != nil {
		return err
	}
	for _, char := range owned {
		pets, err := w.petRepo.FindByCharacterID(ctx, char.ID)
		if err != nil {
			return err
		}
		slices.SortFunc(pets, func(a, b *domainpet.Pet) int { return a.ClientState() - b.ClientState() })
		slices.Reverse(pets)
		repaired := 0
		for _, one := range pets {
			added, err := w.giveBirthSkills(ctx, one)
			if err != nil {
				return fmt.Errorf("pet %d: %w", one.ID, err)
			}
			if added > 0 {
				repaired++
			}
		}
		fmt.Printf("%s: %d of %d pets got missing birth skills\n", char.Name, repaired, len(pets))
	}
	return nil
}

func (w *world) giveBirthSkills(ctx context.Context, p *domainpet.Pet) (int, error) {
	missing := w.missingBirthSkills(p)
	for _, id := range missing {
		slot := birthSlot(p)
		if slot == 0 {
			return 0, fmt.Errorf("no slot for skill %d", id)
		}
		if _, err := w.pets.ApplyPetSkillUpgrade(ctx, slot, &pet.PetSkillUpgrade{Pet: p, SkillID: id}, false); err != nil {
			return 0, err
		}
	}
	return len(missing), nil
}

func (w *world) missingBirthSkills(p *domainpet.Pet) []int {
	known := map[string]bool{}
	for _, learned := range p.LearnedSkillSlots() {
		if row := w.data.GetSkill(learned.ID); row != nil {
			known[row.CodeName] = true
		}
	}
	born := &domainpet.Pet{TemplateID: p.TemplateID, Property: map[string]interface{}{}}
	w.pets.SeedDefaultSkills(born)
	missing := []int{}
	for _, skill := range born.LearnedSkillSlots() {
		if row := w.data.GetSkill(skill.ID); row != nil && !known[row.CodeName] {
			missing = append(missing, w.highestLevel(row.CodeName, skill.ID))
		}
	}
	return missing
}

func (w *world) highestLevel(code string, id int) int {
	best := w.data.GetSkill(id)
	for _, row := range w.data.GetAllSkills() {
		if row.CodeName == code && row.Level > best.Level && int(row.Level) <= skillLevels {
			best = row
		}
	}
	return int(best.ID)
}

func birthSlot(p *domainpet.Pet) int {
	for slot := 1; slot <= domainpet.TotalPetSkillSlots; slot++ {
		if value := p.SkillSlotValue(slot); value == 0 || slot <= freeSlotsAtBirth && value < 0 {
			return slot
		}
	}
	for _, spare := range spareSkills {
		for _, learned := range p.LearnedSkillSlots() {
			if learned.ID == spare {
				return learned.Slot
			}
		}
	}
	return 0
}
