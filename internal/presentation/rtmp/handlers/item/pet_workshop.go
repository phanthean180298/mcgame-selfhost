// Pet workshop: stars, fusion, washing, point reset and illusion. Every call takes its item or pets before it rolls.
// The answers follow the field names the panel reads.
package item

import (
	"errors"
	"fmt"

	apppet "mcgame-server/internal/application/pet"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	workshopItemType = 507
	pillPoints       = 1
	pillAptitude     = 2
	pillStar         = 3
	pillGrowth       = 4
	pillStarClear    = 5
	pillBlessing     = 6
	seniorAptitudeID = 1652
	seniorPillID     = 3014
	starBuffID       = 3262
	petFusionRightID = 6

	noteWrongInput = "Vui lòng đặt pet và vật phẩm chính xác!"
	noteNoStar     = "Đã đạt số sao tối đa!"
	noteMaterial   = "Pet phụ phải cùng loại, cùng phẩm chất, đã gỡ trang bị và thú hồn, không ra trận."
	noteNoGiven    = "Pet chưa cộng điểm thuộc tính nào."
	noteStarClear  = "Số sao của pet đã về 0."
)

func (h *Handler) registerPetWorkshop(dispatcher *rtmp.RPCDispatcher) {
	for name, call := range map[string]rtmp.HandlerFunc{
		"petStar":       h.starPet,
		"petStarClear":  h.clearPetStars,
		"petJoin":       h.fusePets,
		"seniorPetJoin": h.fusePetsSenior,
		"petXd":         h.resetPetPoints,
		"petPzXsd":      h.washPetGrowth,
		"petXsd":        h.washPetAptitude,
		"petEat":        h.eatPet,
		"ensurePetEat":  h.keepIllusion,
	} {
		dispatcher.Register(name, locked(&h.growthMu, call))
	}
}

func (h *Handler) workshopItem(ctx *rtmp.RPCContext, characterID, itemID int64, propType int) (*domainitem.Item, int) {
	it, err := h.itemService.GetItemByID(ctx.Context, characterID, itemID)
	if err != nil || it == nil || it.IsEquipment() || it.SlotType != domainitem.SlotTypeBag || it.StackCount < 1 {
		return nil, 0
	}
	tpl := h.gameData.GetItem(it.TemplateID)
	if tpl == nil || int(tpl.Type) != workshopItemType || int(tpl.PropType) != propType {
		return nil, 0
	}
	return it, int(tpl.ProplNum)
}

func (h *Handler) workshopPair(ctx *rtmp.RPCContext, args []interface{}, propType int) (int64, *domainpet.Pet, *domainitem.Item, int, error) {
	characterID, ids, err := wingCaller(ctx, args, 2)
	if err != nil {
		return 0, nil, nil, 0, err
	}
	p, err := h.petService.FindOwnedPet(ctx.Context, characterID, ids[0])
	if err != nil {
		return 0, nil, nil, 0, err
	}
	it, power := h.workshopItem(ctx, characterID, ids[1], propType)
	return characterID, p, it, power, nil
}

func (h *Handler) saveWorked(ctx *rtmp.RPCContext, p *domainpet.Pet, action string) error {
	err := h.petService.SaveWorked(ctx.Context, p)
	if err != nil {
		h.logger.Error("pet workshop paid but not saved", zap.String("action", action), zap.Int64("pet_id", p.ID), zap.Error(err))
		return err
	}
	return sendPetProperty(ctx, p)
}

func sendPetProperty(ctx *rtmp.RPCContext, p *domainpet.Pet) error {
	data, _ := p.ToDTO()["data"].(map[string]interface{})
	return ctx.Connection.SendCallback("onRefreshPetProp", map[string]interface{}{"id": p.ID, "s": data["property"]})
}

func (h *Handler) starBuffed(ctx *rtmp.RPCContext, characterID int64) bool {
	if h.buffService == nil {
		return false
	}
	buffs, err := h.buffService.ListActive(ctx.Context, characterID)
	if err != nil {
		return false
	}
	for _, buff := range buffs {
		if buff.BuffID == starBuffID {
			return true
		}
	}
	return false
}

func (h *Handler) starPet(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, p, pill, power, err := h.workshopPair(ctx, args, pillStar)
	if err != nil {
		return nil, err
	}
	if pill == nil {
		return growthRefused(ctx, noteWrongInput)
	}
	odds, ok := p.StarOdds(h.starBuffed(ctx, characterID))
	if !ok {
		return growthRefused(ctx, noteNoStar)
	}
	safeID, _ := parseFlexibleInt64(lastArg(args, 2))
	safe, safeLeft, lockedSpent := false, 0, pill.IsBound
	if safeID > 0 {
		blessing, _ := h.workshopItem(ctx, characterID, safeID, pillBlessing)
		if blessing == nil {
			return growthRefused(ctx, noteWrongInput)
		}
		left, taken := h.takeStack(ctx, characterID, blessing, 1)
		if !taken {
			return nil, nil
		}
		safe, safeLeft, lockedSpent = true, left.StackCount, lockedSpent || blessing.IsBound
	}
	left, taken := h.takeStack(ctx, characterID, pill, 1)
	if !taken {
		return nil, nil
	}
	won := domainpet.Roll()*100 < float64(odds)
	p.StarResult(won, safe, float64(power))
	lockedNow := p.LockBySpending(lockedSpent)
	if err := h.saveWorked(ctx, p, "star"); err != nil {
		return nil, err
	}
	rtmputils.SendPetLocked(ctx, p.ID, lockedNow)
	return map[string]interface{}{
		"petId": p.ID, "starNum": p.UpgradeNum, "growRateAdd": p.GrowRateAdd, "starSlotId": pill.ID,
		"num": left.StackCount, "starSafeNum": safeLeft, "flag": won,
	}, nil
}

func (h *Handler) clearPetStars(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, p, pill, _, err := h.workshopPair(ctx, args, pillStarClear)
	if err != nil {
		return nil, err
	}
	if pill == nil || p.UpgradeNum == 0 {
		return growthRefused(ctx, noteWrongInput)
	}
	left, taken := h.takeStack(ctx, characterID, pill, 1)
	if !taken {
		return nil, nil
	}
	p.ClearStars()
	lockedNow := p.LockBySpending(pill.IsBound)
	if err := h.saveWorked(ctx, p, "star clear"); err != nil {
		return nil, err
	}
	rtmputils.SendPetLocked(ctx, p.ID, lockedNow)
	return map[string]interface{}{
		"msg": noteStarClear, "flag": true, "petId": p.ID, "starNum": 0, "growRateAdd": 0, "starSlotId": pill.ID, "num": left.StackCount,
	}, nil
}

func (h *Handler) washPetGrowth(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, p, pill, _, err := h.workshopPair(ctx, args, pillGrowth)
	if err != nil {
		return nil, err
	}
	if pill == nil || !p.CanWashGrowth() {
		return growthRefused(ctx, noteWrongInput)
	}
	left, taken := h.takeStack(ctx, characterID, pill, 1)
	if !taken {
		return nil, nil
	}
	before, after := p.WashGrowth(domainpet.Roll())
	if err := h.saveWorked(ctx, p, "growth"); err != nil {
		return nil, err
	}
	return map[string]interface{}{
		"p": p.ID, "t": "growRate", "num": p.GrowRate, "i": pill.ID, "n": left.StackCount, "f": true, "before": before, "after": after,
	}, nil
}

func (h *Handler) washPetAptitude(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, p, pill, kind, err := h.workshopPair(ctx, args, pillAptitude)
	if err != nil {
		return nil, err
	}
	name := domainpet.AptitudeName(kind)
	if pill == nil || name == "" {
		return growthRefused(ctx, noteWrongInput)
	}
	senior := pill.TemplateID >= seniorAptitudeID
	before, after, ok := p.WashAptitude(kind, senior, domainpet.Roll())
	if !ok {
		return growthRefused(ctx, noteWrongInput)
	}
	left, taken := h.takeStack(ctx, characterID, pill, 1)
	if !taken {
		return nil, nil
	}
	if err := h.saveWorked(ctx, p, "aptitude"); err != nil {
		return nil, err
	}
	return map[string]interface{}{
		"p": p.ID, "t": name, "type": name, "num": max(before, after), "i": pill.ID, "n": left.StackCount,
		"f": true, "aptHigh": senior, "before": before, "after": after,
	}, nil
}

func (h *Handler) resetPetPoints(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, p, pill, _, err := h.workshopPair(ctx, args, pillPoints)
	if err != nil {
		return nil, err
	}
	if pill == nil || !p.IsBound() || !p.IsDivine() {
		return map[string]interface{}{"f": false}, nil
	}
	if p.GivenPoints() == 0 {
		return growthRefused(ctx, noteNoGiven)
	}
	if _, taken := h.takeStack(ctx, characterID, pill, 1); !taken {
		return nil, nil
	}
	p.ResetPoints()
	if err := h.saveWorked(ctx, p, "points"); err != nil {
		return nil, err
	}
	return map[string]interface{}{"f": true, "pet": map[string]interface{}{
		"attStrength": p.Property["finalStrength"], "attAgility": p.Property["finalAgility"], "attStamina": p.Property["finalStamina"],
		"attIntelligence": p.Property["finalIntelligence"], "attEnergy": p.Property["finalEnergy"], "attLastPoint": p.AttrPoints,
	}}, nil
}

func (h *Handler) fusePets(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, ids, err := wingCaller(ctx, args, 1+domainpet.FusionMaterials)
	if err != nil {
		return nil, err
	}
	return h.fuse(ctx, characterID, ids, false)
}

func (h *Handler) fusePetsSenior(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	list, _ := lastArg(args, 0).([]interface{})
	characterID, ids, err := wingCaller(ctx, list, len(list))
	if err != nil {
		return nil, err
	}
	if len(ids) <= domainpet.FusionMaterials {
		return growthRefused(ctx, noteMaterial)
	}
	return h.fuse(ctx, characterID, ids, true)
}

func (h *Handler) fuse(ctx *rtmp.RPCContext, characterID int64, ids []int64, senior bool) (interface{}, error) {
	main, err := h.petService.FindOwnedPet(ctx.Context, characterID, ids[0])
	if err != nil {
		return nil, err
	}
	color := main.Color()
	odds, ok := domainpet.SeniorOdds(color, len(ids)-1)
	if !senior {
		odds, ok = domainpet.FusionOdds(color, h.vipRightValue(ctx, characterID, petFusionRightID))
	}
	if !ok {
		return growthRefused(ctx, noteGrowthDone)
	}
	materials, err := h.petService.Materials(ctx.Context, characterID, main, ids[1:])
	if errors.Is(err, apppet.ErrUnfitMaterial) {
		return growthRefused(ctx, noteMaterial)
	}
	if err != nil {
		return nil, err
	}
	bound := main.IsBound()
	for _, material := range materials {
		if material.TemplateID != main.TemplateID || material.Color() != color {
			return growthRefused(ctx, noteMaterial)
		}
		bound = bound || material.IsBound()
	}
	if senior {
		pills := domainpet.SeniorPills(color, len(materials))
		changes, lockedSpent, err := h.itemService.ConsumeCarriedItemsForPet(ctx.Context, characterID, seniorPillID, pills, bound)
		if errors.Is(err, pkgerrors.ErrInsufficientFunds) {
			return growthRefused(ctx, fmt.Sprintf("Cần %d viên Nội Đơn Tinh Linh", pills))
		}
		if err != nil {
			return nil, err
		}
		h.sendInventoryChanges(ctx, changes)
		bound = bound || lockedSpent
	}
	if err := h.petService.UseUp(ctx.Context, materials); err != nil {
		h.logger.Error("pet fusion: materials not all taken", zap.Int64("character_id", characterID), zap.Error(err))
		return nil, err
	}
	for _, material := range materials {
		_ = ctx.Connection.SendCallback("onDelPet", material.ID)
	}
	won, lockedNow := domainpet.Roll()*100 < float64(odds), false
	if won {
		main.FuseUp(domainpet.Roll())
		lockedNow = main.LockBySpending(bound)
	}
	if err := h.saveWorked(ctx, main, "fusion"); err != nil {
		return nil, err
	}
	rtmputils.SendPetLocked(ctx, main.ID, lockedNow)
	h.logger.Info("pets fused", zap.Int64("character_id", characterID), zap.Int64("pet_id", main.ID), zap.Int("materials", len(materials)), zap.Bool("won", won))
	return map[string]interface{}{"flag": won, "pid": main.ID, "grow": main.GrowRate}, nil
}
