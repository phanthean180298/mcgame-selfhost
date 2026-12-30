// Prints the computed numbers of a peak character and its battle pet, the same ones the server sends to the client.
package main

import (
	"context"
	"fmt"

	domainpet "mcgame-server/internal/domain/pet"
)

var petLines = []string{
	"finalHp", "finalMp", "finalAttack", "finalMAttack", "finalDefence", "finalMDefence", "finalSpeed", "finalHit", "finalDodge",
	"finalCritical", "finalResiCritical", "finalCriticalDamage", "finalCombo", "finalCounter", "finalDefy", "finalResiDefy",
	"finalEnhPhyHurt", "finalEnhMagicHurt", "finalPraDef", "finalPraMagDef", "finalRebornRate", "finalBreakReborn",
	"finalDebuffSuccRate", "finalResiDebuff",
}

func (w *world) printSheet(ctx context.Context, p plan) error {
	owned, err := w.characters.FindByAccountID(ctx, p.account)
	if err != nil {
		return err
	}
	for _, found := range owned {
		c, err := w.effective(ctx, found.ID)
		if err != nil {
			return err
		}
		fmt.Printf("\n== %s id %d class %d level %d\n", c.Name, c.ID, c.ClassID, c.Level)
		fmt.Printf("HP %d MP %d attack %d magic %d defence %d magicDefence %d speed %d\n", c.MaxHP, c.MaxMP, c.Attack, c.MagicAttack, c.Defense, c.MagicDefense, c.Speed)
		fmt.Printf("hit %.2f dodge %.2f critical %.2f critDamage %.2f defy %.2f resiCritical %.2f\n", c.FinalHit, c.FinalDodge, c.FinalCritical, c.FinalCriticalDamage, c.FinalDefy, c.FinalResiCritical)
		fmt.Printf("combo %.2f counter %.2f ", c.FinalCombo, c.FinalCounter)
		fmt.Printf("enhance %.2f / %.2f cut %.2f / %.2f\n", c.FinalEnhPhyHurt, c.FinalEnhMagicHurt, c.FinalPraDef, c.FinalPraMagDef)
		if err := w.printPet(ctx, c.ID); err != nil {
			return err
		}
	}
	return nil
}

func (w *world) printPet(ctx context.Context, charID int64) error {
	pets, err := w.pets.GetPetList(ctx, charID)
	if err != nil {
		return err
	}
	for _, pet := range pets {
		if pet.ClientState() != int(domainpet.PetStateBattle) {
			continue
		}
		fmt.Printf("-- pet %s id %d creature %d level %d\n", pet.Name, pet.ID, pet.TemplateID, pet.Level)
		for _, key := range petLines {
			fmt.Printf("%s=%v ", key, pet.Property[key])
		}
		fmt.Println()
		for slot := 1; slot <= domainpet.TotalPetSkillSlots; slot++ {
			if skill := w.data.GetSkill(pet.SkillSlotValue(slot)); skill != nil {
				fmt.Printf("%s %d; ", skill.Name, int(skill.Level))
			}
		}
		fmt.Println()
	}
	fmt.Println("pets:", len(pets))
	return nil
}
