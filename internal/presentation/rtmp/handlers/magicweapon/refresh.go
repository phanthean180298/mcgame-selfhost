// Open-sourced by BaoLT

// What the player sees around a refining roll: the reason of a refusal, the
// stones that were used and the gold paid for missing ones. Every changing call
// runs alone and then shows the stone stack it used and the spirit points left.
package magicweapon

import (
	appmw "mcgame-server/internal/application/magicweapon"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const noStone = -1

func (h *Handler) oneAtATime(stoneArg int, call rtmp.HandlerFunc) rtmp.HandlerFunc {
	return func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
		h.mu.Lock()
		defer h.mu.Unlock()
		reply, err := call(ctx, args)
		if err != nil {
			h.logger.Warn("magic weapon call refused", zap.String("character_id", ctx.CharacterID), zap.Error(err))
			h.tellRefusal(ctx, err)
			return nil, nil
		}
		h.pushSpentStones(ctx, stoneArg, args)
		return reply, nil
	}
}

func (h *Handler) pushSpentStones(ctx *rtmp.RPCContext, stoneArg int, args []interface{}) {
	charID, ok := h.characterID(ctx)
	if !ok || ctx.Connection == nil {
		return
	}
	if char := h.reloadChar(ctx.Context, charID); char != nil {
		_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"spirituality": char.Spirituality})
	}
	if stoneArg == noStone || stoneArg >= len(args) || h.itemService == nil {
		return
	}
	stones := unwrapInt64Array(args[stoneArg])
	if id, single := parseFlexibleInt64(args[stoneArg]); single {
		stones = []int64{id}
	}
	for _, id := range stones {
		stone, err := h.itemService.GetItemByID(ctx.Context, charID, id)
		if err == nil && stone != nil {
			h.pushItemUpdate(ctx, stone)
			continue
		}
		_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(id))
	}
}

func (h *Handler) tellRefusal(ctx *rtmp.RPCContext, err error) {
	if ctx == nil || ctx.Connection == nil {
		return
	}
	_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", rtmp.PublicMessage(err))
}

func (h *Handler) pushRefineCost(ctx *rtmp.RPCContext, res *appmw.SuccinctRollResult) {
	if ctx == nil || ctx.Connection == nil {
		return
	}
	if res.Paid {
		_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"gold": res.Gold, "goldBind": res.GoldBind})
	}
	for _, change := range res.Spent {
		if change.Deleted {
			_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(change.Item.ID), float64(change.Item.CalculateSID()))
			continue
		}
		h.pushItemUpdate(ctx, change.Item)
	}
}
