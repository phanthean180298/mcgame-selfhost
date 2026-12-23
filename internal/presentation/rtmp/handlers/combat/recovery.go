// Open-sourced by BaoLT

// Combat recovery and relive handlers. The maze, the blood bag, the free revive and the revive
// inside a boss fight are not built. The client never offers them, and the old answers healed anyone
// who asked, so those calls are refused.
package combat

import (
	"strconv"

	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const reviveItemID = 721

func (h *Handler) MazeRecover(*rtmp.RPCContext, []interface{}) (interface{}, error) {
	return nil, pkgerrors.ErrMethodNotFound
}

func (h *Handler) UseBloodBag(*rtmp.RPCContext, []interface{}) (interface{}, error) {
	return nil, pkgerrors.ErrMethodNotFound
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
		return map[string]interface{}{"success": true}, nil
	}

	used, err := h.itemService.ConsumeItemByTemplateID(ctx.Context, characterID, reviveItemID)
	if err != nil {
		return nil, err
	}
	if used == nil {
		_ = ctx.Connection.SendCallback("onMidNote", "Bạn không có Hình Nhân để hồi sinh.")
		return rtmp.ErrorToResponse(pkgerrors.ErrItemNotFound), nil
	}
	if used.StackCount > 0 {
		_ = ctx.Connection.SendCallback("onAddCharactorSlot", used.ToDTO())
	} else {
		_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(used.ID), float64(used.CalculateSID()))
	}

	char.CurrentHP = char.MaxHP
	char.CurrentMP = char.MaxMP
	if err := h.charService.Save(ctx.Context, char); err != nil {
		return nil, err
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{
		"currentHp": char.CurrentHP,
		"currentMp": char.CurrentMP,
	})
	h.logger.Info("Revived with an item", zap.Int64("character_id", characterID))

	return map[string]interface{}{"success": true}, nil
}

func (h *Handler) ReliveSwitch(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	h.logger.Debug("Relive switch requested",
		zap.String("character_id", ctx.CharacterID))

	return 1, nil
}

func (h *Handler) QuitWatch(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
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
