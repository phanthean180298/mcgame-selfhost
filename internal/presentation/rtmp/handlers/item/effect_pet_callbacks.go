// Open-sourced by BaoLT

package item

import (
	"strconv"

	domainpet "mcgame-server/internal/domain/pet"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
)

type itemCallbackSender interface {
	SendCallback(method string, args ...interface{}) error
}

func sendUpdatedPetCallbacks(sender itemCallbackSender, pets []*domainpet.Pet, leveled bool) {
	if sender == nil {
		return
	}
	for _, pet := range pets {
		if pet == nil {
			continue
		}
		_ = sender.SendCallback("onUpdatePet", float64(pet.ID), "life", strconv.Itoa(pet.Life))
		_ = sender.SendCallback("onUpdatePet", float64(pet.ID), "exp", strconv.FormatInt(pet.ClientExperience(), 10))
		if leveled {
			_ = sender.SendCallback("onUpdatePet", float64(pet.ID), "level", strconv.Itoa(pet.Level))
			rtmputils.SendPetSoulSlots(sender, pet)
		}
		if data, ok := pet.ToDTO()["data"].(map[string]interface{}); ok && data["property"] != nil {
			_ = sender.SendCallback("onRefreshPetProp", map[string]interface{}{"id": pet.ID, "s": data["property"]})
		}
		if pet.IsBound() {
			_ = sender.SendCallback("onUpdatePet", float64(pet.ID), "binded", float64(1))
		}
	}
}
