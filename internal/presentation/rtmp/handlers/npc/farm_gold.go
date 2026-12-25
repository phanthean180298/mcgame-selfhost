// Gold paid for a farm action, or given back when the action fails.
package npc

import (
	"errors"

	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

var errGoldTooLow = errors.New("not enough gold")

func (h *Handler) changeGold(ctx *rtmp.RPCContext, characterID int64, amount int64) error {
	if h.charService == nil {
		return pkgerrors.ErrSystemError
	}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return err
	}
	if char.Gold+amount < 0 {
		return errGoldTooLow
	}
	char.Gold += amount
	if err := h.charService.Update(ctx.Context, char); err != nil {
		char.Gold -= amount
		return err
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"gold": char.Gold})
	return nil
}
