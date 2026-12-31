// Open-sourced by BaoLT

// Combat recovery and relive handlers. The free revive and the revive
// inside a boss fight are not built. The client never offers them, and the old answers healed anyone
// who asked, so those calls are refused. Without a Hình Nhân in the bag one is bought for 18 gold and
// used at once, as the question of the original says (BATTLESTAGE_S 1 and 15); 18 is its shop price.
// Who already stands takes nothing and pays nothing, but is told its health: a client that still
// believes it is down would ask for ever.
package combat

import (
	"strconv"

	"mcgame-server/internal/domain/audit"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	reviveItemGold     = 18
	chosenFreeGold     = 4
	noteNoGoldToRevive = "Không đủ 18 vàng để mua Hình Nhân."
)

var reviveItemIDs = []int{721, 1479}

func standUp(char *character.Character, price int64, maxHP, maxMP int) bool {
	purse := &char.GoldBind
	if char.SelectedGoldType == chosenFreeGold {
		purse = &char.Gold
	}
	if *purse < price {
		return false
	}
	*purse -= price
	char.CurrentHP, char.CurrentMP = maxHP, maxMP
	return true
}

func tellVitals(sender battleProgressCallbackSender, char *character.Character) {
	_ = sender.SendCallback("onUPP", map[string]interface{}{"currentHp": char.CurrentHP, "currentMp": char.CurrentMP})
}

func (h *Handler) BBGoldRelive(*rtmp.RPCContext, []interface{}) (interface{}, error) {
	return nil, pkgerrors.ErrMethodNotFound
}

func (h *Handler) BBNormalRelive(*rtmp.RPCContext, []interface{}) (interface{}, error) {
	return nil, pkgerrors.ErrMethodNotFound
}

func (h *Handler) FreeRelive(*rtmp.RPCContext, []interface{}) (interface{}, error) {
	return nil, pkgerrors.ErrMethodNotFound
}

func (h *Handler) ReliveUseItem(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	if ctx.Connection.IsInBattle() {
		return nil, pkgerrors.ErrInBattle
	}

	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}
	if char.CurrentHP > 0 {
		tellVitals(ctx.Connection, char)
		return map[string]interface{}{"success": true}, nil
	}

	used, _, err := h.itemService.ConsumeItemByTemplateIDs(ctx.Context, characterID, reviveItemIDs)
	if err != nil {
		return nil, err
	}
	price := int64(0)
	if used == nil {
		price = reviveItemGold
	}
	maxHP, maxMP := h.itemService.EffectiveMax(ctx.Context, char)
	before := *char
	if !standUp(char, price, maxHP, maxMP) {
		return rtmp.NewErrorResponse(400, noteNoGoldToRevive), nil
	}
	if err := h.charService.Save(audit.WithReason(ctx.Context, "revive"), char); err != nil {
		char.Gold, char.GoldBind, char.CurrentHP, char.CurrentMP = before.Gold, before.GoldBind, before.CurrentHP, before.CurrentMP
		return nil, err
	}
	if used != nil {
		if used.StackCount > 0 {
			_ = ctx.Connection.SendCallback("onAddCharactorSlot", used.ToDTO())
		} else {
			_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(used.ID), float64(used.CalculateSID()))
		}
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{
		"currentHp": char.CurrentHP,
		"currentMp": char.CurrentMP,
		"gold":      char.Gold,
		"goldBind":  char.GoldBind,
	})
	h.logger.Info("Revived on the spot", zap.Int64("character_id", characterID), zap.Int64("gold", price))

	return map[string]interface{}{"success": true}, nil
}

func (h *Handler) ReliveSwitch(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	h.logger.Debug("Relive switch requested",
		zap.String("character_id", ctx.CharacterID))

	return 1, nil
}

func (h *Handler) QuitWatch(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	h.stopWatching(ctx.Connection)
	var battleID string
	if len(args) >= 1 && args[0] != nil {
		switch v := args[0].(type) {
		case string:
			battleID = v
		}
	}

	if battleID == "" {
		battleID = ctx.Connection.GetBattleID()
	}

	if battleID != "" {
		battle, err := h.combatService.GetBattle(battleID)
		if err == nil {
			battle.RemoveWatcher(ctx.Connection)
			h.logger.Info("QuitWatch: watcher removed",
				zap.String("battle_id", battleID),
				zap.String("character_id", ctx.CharacterID))
		}
	}

	h.logger.Info("Quit watch battle",
		zap.String("character_id", ctx.CharacterID),
		zap.String("battle_id", battleID))

	return map[string]interface{}{
		"success": true,
	}, nil
}
