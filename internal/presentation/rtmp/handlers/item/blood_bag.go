// Blood bag calls: buying a reserve for gold, and healing from it once a battle is over.
package item

import (
	"strconv"

	"mcgame-server/internal/application/bloodbag"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (h *Handler) SetBloodBag(service *bloodbag.Service) {
	h.bloodBag = service
}

func (h *Handler) BuyBloodBag(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	order, _ := lastArg(args, 0).(map[string]interface{})
	slot, okSlot := parseFlexibleInt64(order["bt"])
	amount, okAmount := parseFlexibleInt64(order["bn"])
	if h.bloodBag == nil || !okSlot || !okAmount {
		return nil, pkgerrors.ErrInvalidArgs
	}
	if err := h.bloodBag.Check(ctx.Context, characterID, int(slot), amount); err != nil {
		return nil, pkgerrors.ErrInvalidInput
	}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	price := bloodbag.Price(amount)
	if !charHasGold(char, price) {
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", "Không đủ vàng.")
		return nil, nil
	}
	charDeductGold(char, price)
	if err := h.charService.Update(ctx.Context, char); err != nil {
		return nil, err
	}
	reserve, err := h.bloodBag.Add(ctx.Context, characterID, int(slot), amount)
	if err != nil {
		charDeductGold(char, -price)
		refundErr := h.charService.Update(ctx.Context, char)
		h.logger.Error("blood bag not filled, gold given back", zap.Int64("character_id", characterID), zap.Int64("gold", price), zap.Error(err), zap.NamedError("refund_error", refundErr))
		return nil, pkgerrors.ErrSystemError
	}
	update := charGoldUpdatePayload(char)
	update["ep"] = reserve.Text()
	_ = ctx.Connection.SendCallback("onUPP", update)
	return nil, nil
}

func (h *Handler) UseBloodBag(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	if h.bloodBag == nil || ctx.Connection.IsInBattle() {
		return nil, nil
	}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	var wanted bloodbag.Reserve
	if char.CurrentHP > 0 {
		maxHP, maxMP := h.itemService.EffectiveMax(ctx.Context, char)
		wanted[bloodbag.CharacterHP] = int64(maxHP - char.CurrentHP)
		wanted[bloodbag.CharacterMP] = int64(maxMP - char.CurrentMP)
	}
	var pet *domainpet.Pet
	if h.petService != nil {
		pet, err = h.petService.GetActivePetForRecovery(ctx.Context, characterID)
		if err != nil {
			return nil, err
		}
	}
	if pet != nil {
		wanted[bloodbag.PetHP] = int64(pet.MaxHP - pet.CurrentHP)
		wanted[bloodbag.PetMP] = int64(pet.MaxMP - pet.CurrentMP)
	}
	taken, left, err := h.bloodBag.Take(ctx.Context, characterID, wanted)
	if err != nil {
		return nil, err
	}
	update := map[string]interface{}{"ep": left.Text()}
	if taken[bloodbag.CharacterHP]+taken[bloodbag.CharacterMP] > 0 {
		char.CurrentHP += int(taken[bloodbag.CharacterHP])
		char.CurrentMP += int(taken[bloodbag.CharacterMP])
		if err := h.charService.Update(ctx.Context, char); err != nil {
			return nil, err
		}
		update["currentHp"], update["currentMp"] = char.CurrentHP, char.CurrentMP
	}
	if taken[bloodbag.PetHP]+taken[bloodbag.PetMP] > 0 {
		pet.CurrentHP += int(taken[bloodbag.PetHP])
		pet.CurrentMP += int(taken[bloodbag.PetMP])
		if err := h.petService.Save(ctx.Context, pet); err != nil {
			return nil, err
		}
		sendRecoverPetCallbacks(ctx, pet)
	}
	_ = ctx.Connection.SendCallback("onUPP", update)
	return nil, nil
}
