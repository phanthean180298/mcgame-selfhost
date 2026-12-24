// Open-sourced by BaoLT

// Tells the client how many soul slots a pet has after a level up, so the soul
// panel opens the new slot without signing in again, and shows the skill the level raised.
package utils

import (
	domainpet "mcgame-server/internal/domain/pet"
)

type petSoulSlotSender interface {
	SendCallback(method string, args ...interface{}) error
}

func SendPetSoulSlots(sender petSoulSlotSender, pet *domainpet.Pet) {
	if sender == nil || pet == nil {
		return
	}
	SendPetSkills(sender, pet)
	open := domainpet.OpenSoulSlots(pet.Level)
	if open == 0 {
		return
	}
	_ = sender.SendCallback("onPetLevelUp", map[string]interface{}{"openNum": open, "pid": pet.ID})
}
