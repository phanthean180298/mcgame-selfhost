// Shows the client the skills a pet has now. A level up can raise a skill, and putting on or taking off
// equipment can change the form of one, so every learned slot is sent with the form the client should use.
package utils

import (
	"fmt"

	domainpet "mcgame-server/internal/domain/pet"
)

func SendPetSkills(sender petSoulSlotSender, pet *domainpet.Pet) {
	if sender == nil || pet == nil {
		return
	}
	for _, learned := range pet.LearnedSkillSlots() {
		_ = sender.SendCallback("onUpdatePet", float64(pet.ID), fmt.Sprintf("skill%d", learned.Slot), float64(pet.ShownSkill(learned.Slot)))
	}
}
