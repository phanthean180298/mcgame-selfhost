// Illusion: one pet is used up to give another a share of one aptitude. The new value waits until the player keeps it.
// Lucky stones add 20% each; purple stones only work with a purple material pet.
package item

import (
	"errors"

	apppet "mcgame-server/internal/application/pet"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

const (
	luckyStoneType  = 7
	purpleLuckyID   = 2325
	purplePetColor  = 3
	illusionMaxOdds = 100
	illusionArgs    = 6
	noteIllusionWon = "Ảo hóa thành công!"
	noteIllusionOut = "Ảo hóa thất bại!"
	noteIllusionSet = "Đã áp dụng tư chất ảo hóa."
)

func (h *Handler) secondPassword(ctx *rtmp.RPCContext, value interface{}) bool {
	hash, _ := value.(string)
	if hash == "" {
		return false
	}
	if err := rtmputils.VerifySecondaryPassword(ctx.Context, h.accountRepo, ctx.AccountID, hash); err != nil {
		if err := rtmputils.NotifySecondaryPasswordFailure(ctx.Connection); err != nil {
			h.logger.Error("pet illusion: password notice not sent", zap.Error(err))
		}
		return false
	}
	if err := rtmputils.CacheSecondaryPassword(ctx.Connection, hash); err != nil {
		h.logger.Error("pet illusion: password not cached", zap.Error(err))
	}
	return true
}

func (h *Handler) luckyStones(ctx *rtmp.RPCContext, characterID int64, args []interface{}, cost *domainpet.Pet, odds float64) (*domainitem.Item, int, bool) {
	id, ok := parseFlexibleInt64(args[2])
	if !ok || id <= 0 {
		return nil, 0, true
	}
	wanted, _ := parseFlexibleInt64(args[3])
	if wanted < 1 {
		return nil, 0, true
	}
	stone, _ := h.workshopItem(ctx, characterID, id, luckyStoneType)
	if stone == nil || (stone.TemplateID == purpleLuckyID && cost.Color() != purplePetColor) || int64(stone.StackCount) < wanted {
		return nil, 0, false
	}
	useful := 0
	for useful < int(wanted) && odds+float64(useful*domainpet.LuckStonePercent()) < illusionMaxOdds {
		useful++
	}
	return stone, useful, true
}

func (h *Handler) eatPet(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, ids, err := wingCaller(ctx, args, 2)
	if err != nil {
		return nil, err
	}
	if len(args) < illusionArgs || !h.secondPassword(ctx, args[5]) {
		return nil, nil
	}
	kind, _ := parseFlexibleInt64(args[4])
	if domainpet.AptitudeName(int(kind)) == "" {
		return growthRefused(ctx, noteWrongInput)
	}
	main, err := h.petService.FindOwnedPet(ctx.Context, characterID, ids[0])
	if err != nil {
		return nil, err
	}
	materials, err := h.petService.Materials(ctx.Context, characterID, main, ids[1:])
	if errors.Is(err, apppet.ErrUnfitMaterial) {
		return growthRefused(ctx, "Phải gỡ trang bị của pet phụ trước khi ảo hóa")
	}
	if err != nil {
		return nil, err
	}
	cost := materials[0]
	odds, ok := domainpet.IllusionOdds(main, cost)
	if !ok {
		return growthRefused(ctx, noteWrongInput)
	}
	stone, stones, ok := h.luckyStones(ctx, characterID, args, cost, odds)
	if !ok {
		return growthRefused(ctx, noteWrongInput)
	}
	if stones > 0 {
		if _, taken := h.takeStack(ctx, characterID, stone, stones); !taken {
			return nil, nil
		}
	}
	if err := h.petService.UseUp(ctx.Context, materials); err != nil {
		return nil, err
	}
	_ = ctx.Connection.SendCallback("onDelPet", cost.ID)
	odds += float64(stones * domainpet.LuckStonePercent())
	answer := map[string]interface{}{"msg": noteIllusionOut, "costItem": stones, "costPet": true, "succ": false, "isHint": false, "petId": main.ID}
	main.DropIllusionDraft()
	if domainpet.Roll()*illusionMaxOdds < odds {
		value := cost.IllusionValue(int(kind), domainpet.Roll())
		main.DraftIllusion(int(kind), value)
		answer["msg"], answer["isHint"], answer["aptType"], answer["value"] = noteIllusionWon, true, kind, value
	}
	h.logger.Info("pet illusion", zap.Int64("character_id", characterID), zap.Int64("pet_id", main.ID), zap.Int64("used_pet_id", cost.ID), zap.Any("won", answer["isHint"]))
	return answer, h.saveWorked(ctx, main, "illusion")
}

func (h *Handler) keepIllusion(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	_, p, err := h.ownPet(ctx, args)
	if err != nil {
		return nil, err
	}
	name, value, ok := p.TakeIllusion()
	if !ok {
		return nil, nil
	}
	if err := h.saveWorked(ctx, p, "illusion kept"); err != nil {
		return nil, err
	}
	return map[string]interface{}{"msg": noteIllusionSet, "succ": true, "propName": name, "value": value, "petId": p.ID}, nil
}
