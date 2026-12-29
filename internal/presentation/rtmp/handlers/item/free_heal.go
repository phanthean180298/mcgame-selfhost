// Free healing outside a battle (the owner, 29 December 2026): a press on the name of the character or of the pet
// fills health and mana of both, without an item or a price. The call is the one the original used for the blood bag.
// It takes no arguments, so it can only reach the character of the connection and its own active pet. In a battle it
// does nothing, and a fallen character stays down: getting up is the choice between a Hình Nhân and the safe place.
package item

import (
	"strconv"

	domainchar "mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

func fillCharacter(char *domainchar.Character, maxHP, maxMP int) bool {
	if char.CurrentHP <= 0 || (char.CurrentHP >= maxHP && char.CurrentMP >= maxMP) {
		return false
	}
	char.CurrentHP, char.CurrentMP = max(char.CurrentHP, maxHP), max(char.CurrentMP, maxMP)
	return true
}

func fillPet(pet *domainpet.Pet) bool {
	if pet == nil || (pet.CurrentHP >= pet.MaxHP && pet.CurrentMP >= pet.MaxMP) {
		return false
	}
	pet.CurrentHP, pet.CurrentMP = max(pet.CurrentHP, pet.MaxHP), max(pet.CurrentMP, pet.MaxMP)
	return true
}

func (h *Handler) UseBloodBag(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	if ctx.Connection.IsInBattle() {
		return nil, pkgerrors.ErrInBattle
	}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	if char.CurrentHP <= 0 {
		return nil, pkgerrors.ErrCharacterFallen
	}
	if maxHP, maxMP := h.itemService.EffectiveMax(ctx.Context, char); fillCharacter(char, maxHP, maxMP) {
		if err := h.charService.Update(ctx.Context, char); err != nil {
			return nil, err
		}
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"currentHp": char.CurrentHP, "currentMp": char.CurrentMP})
	if h.petService == nil {
		return true, nil
	}
	pet, err := h.petService.GetActivePetForRecovery(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	if fillPet(pet) {
		if err := h.petService.Save(ctx.Context, pet); err != nil {
			return nil, err
		}
		sendRecoverPetCallbacks(ctx, pet)
	}
	return true, nil
}
