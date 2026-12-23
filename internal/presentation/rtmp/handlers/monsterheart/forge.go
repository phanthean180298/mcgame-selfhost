// Open-sourced by BaoLT

// Melting and fusing hearts, raising vessels and opening holes. Diamonds are taken from the bag before the
// hole opens and are given back when it does not.
package monsterheart

import (
	"errors"

	appitem "mcgame-server/internal/application/item"
	appmonsterheart "mcgame-server/internal/application/monsterheart"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

type forgeAction func(ctx *rtmp.RPCContext, before *domainchar.Character, args []interface{}) error

func (h *Handler) forge(count int, action forgeAction) rtmp.HandlerFunc {
	return func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
		charID, ok := h.charIDFromCtx(ctx)
		if !ok || h.service == nil || h.chars == nil || len(args) < count {
			return nil, nil
		}
		char, err := h.chars.GetByID(ctx.Context, charID)
		if err != nil {
			return nil, err
		}
		before := *char
		if err := action(ctx, &before, args); err != nil {
			return h.refuse(ctx, charID, err)
		}
		return nil, nil
	}
}

func (h *Handler) refuse(ctx *rtmp.RPCContext, charID int64, err error) (interface{}, error) {
	h.logger.Warn("monster heart action refused", zap.Int64("char_id", charID), zap.Error(err))
	text := "Không thể thực hiện, vui lòng thử lại"
	switch {
	case errors.Is(err, appmonsterheart.ErrNoGold):
		text = "Không đủ vàng"
	case errors.Is(err, appmonsterheart.ErrNoCrystal):
		text = "Tâm Tinh Thạch không đủ"
	case errors.Is(err, appmonsterheart.ErrItemNotInBag):
		text = "Ma Tâm không đủ"
	case errors.Is(err, appmonsterheart.ErrWrongKind):
		text = "Lỗ này không khảm được loại Ma Tâm này"
	case errors.Is(err, appmonsterheart.ErrHoleClosed):
		text = "Lỗ này chưa được kích hoạt"
	case errors.Is(err, appmonsterheart.ErrTopLevel):
		text = "Đã max cấp"
	case errors.Is(err, errNoDiamonds):
		text = "Vui lòng lấy Kim Cương trong túi ra"
	}
	_ = ctx.Connection.SendCallback("onMidNote", text)
	return nil, nil
}

var errNoDiamonds = errors.New("monsterheart: not enough diamonds")

func (h *Handler) sendPurse(ctx *rtmp.RPCContext, before, after *domainchar.Character) {
	spent := []rtmputils.MinusMoneyEntry{}
	for _, purse := range []struct {
		name     string
		old, now int64
	}{
		{"gold", before.Gold, after.Gold},
		{"monsterHeart", int64(before.MonsterHeart), int64(after.MonsterHeart)},
		{"mhjingshi", int64(before.MhJingshi), int64(after.MhJingshi)},
	} {
		if purse.now > purse.old {
			_ = ctx.Connection.SendCallback("onAddMoney", float64(after.ID), purse.name, float64(purse.now-purse.old))
		}
		if purse.now < purse.old {
			spent = append(spent, rtmputils.MinusMoneyEntry{CurrentNum: purse.now, MoneyType: purse.name, Num: purse.old - purse.now})
		}
	}
	_ = rtmputils.SendMinusMoneyNew(ctx.Connection, after.ID, spent)
}

func (h *Handler) melt(ctx *rtmp.RPCContext, before *domainchar.Character, args []interface{}) error {
	state, after, kind, err := h.service.Melt(ctx.Context, before.ID, toInt(args[0]), toInt(args[1]))
	if err != nil {
		return err
	}
	h.sendPurse(ctx, before, after)
	return ctx.Connection.SendCallback("updateMonsterHeartBagByType", stateToWire(state)["bag"], kind)
}

func (h *Handler) fuse(ctx *rtmp.RPCContext, before *domainchar.Character, args []interface{}) error {
	all, _ := args[0].(bool)
	useCrystal, _ := args[3].(bool)
	useGold, _ := args[4].(bool)
	order := appmonsterheart.FuseOrder{HeartID: toInt(args[1]), Count: toInt(args[2]), All: all, UseCrystal: useCrystal, UseGold: useGold}
	state, after, made, err := h.service.Fuse(ctx.Context, before.ID, order)
	if err != nil {
		return err
	}
	h.sendPurse(ctx, before, after)
	_ = ctx.Connection.SendCallback("updateMonsterHeartBagByType", stateToWire(state)["bag"], h.service.KindOf(order.HeartID))
	return ctx.Connection.SendCallback("updateMonsterHeartAfterUp", all, made)
}

func (h *Handler) raiseVessel(ctx *rtmp.RPCContext, before *domainchar.Character, args []interface{}) error {
	state, after, err := h.service.RaiseVessel(ctx.Context, before.ID, toInt(args[0]))
	if err != nil {
		return err
	}
	h.sendPurse(ctx, before, after)
	h.pushViewProps(ctx, before.ID)
	data, _ := stateToWire(state)["data"].(map[string]interface{})
	return ctx.Connection.SendCallback("onUpgradeMonsterHeartBox", data["heartBoxLev"])
}

func (h *Handler) openWithGold(ctx *rtmp.RPCContext, before *domainchar.Character, args []interface{}) error {
	state, after, err := h.service.OpenHole(ctx.Context, before.ID, toInt(args[0]), toInt(args[1]), true)
	if err != nil {
		return err
	}
	h.sendPurse(ctx, before, after)
	return ctx.Connection.SendCallback("updateMonsterHeartBox", stateToWire(state)["data"])
}

func (h *Handler) openWithDiamonds(ctx *rtmp.RPCContext, before *domainchar.Character, args []interface{}) error {
	box, hole := toInt(args[0]), toInt(args[1])
	price, err := h.service.HoleDiamonds(box, hole)
	if err != nil {
		return err
	}
	if !h.service.IsHoleClosed(ctx.Context, before.ID, box, hole) {
		return appmonsterheart.ErrHoleOpen
	}
	if price.Count == 0 {
		return h.openWithoutPrice(ctx, before.ID, box, hole)
	}
	if h.items == nil {
		return errNoDiamonds
	}
	spent, err := h.items.ConsumeCarriedItemsByTemplate(ctx.Context, before.ID, price.ItemID, price.Count, 0, price.Color)
	if err != nil {
		return errNoDiamonds
	}
	h.sendSpent(ctx, spent)
	state, _, err := h.service.OpenHole(ctx.Context, before.ID, box, hole, false)
	if err != nil {
		if _, backErr := h.items.AddItemWithBindAndColor(ctx.Context, before.ID, price.ItemID, spent[0].Item.ItemType, price.Count, spent[0].Item.IsBound, price.Color); backErr != nil {
			h.logger.Error("diamonds not given back", zap.Int64("char_id", before.ID), zap.Int("count", price.Count), zap.Int("color", price.Color), zap.Error(backErr))
		}
		return err
	}
	return ctx.Connection.SendCallback("updateMonsterHeartBox", stateToWire(state)["data"])
}

func (h *Handler) openWithoutPrice(ctx *rtmp.RPCContext, charID int64, box, hole int) error {
	state, _, err := h.service.OpenHole(ctx.Context, charID, box, hole, false)
	if err != nil {
		return err
	}
	return ctx.Connection.SendCallback("updateMonsterHeartBox", stateToWire(state)["data"])
}

func (h *Handler) sendSpent(ctx *rtmp.RPCContext, spent []appitem.InventoryChange) {
	for _, change := range spent {
		if change.Deleted {
			_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(change.Item.ID), float64(change.Item.CalculateSID()))
			continue
		}
		_ = ctx.Connection.SendCallback("onUpChaSlotStackNum", float64(change.Item.ID), float64(change.Item.StackCount), float64(change.Item.CalculateSID()))
	}
}
