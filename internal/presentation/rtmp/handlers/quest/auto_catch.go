// autoCatch is a call of the web client only: its automatic player tells which quest it hunts a pet for, 0 for none.
package quest

import (
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

func (h *Handler) AutoCatch(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	questID, err := parseIntArg(args[0])
	if err != nil {
		return nil, err
	}
	if questID <= 0 {
		h.questService.StopAutoCatch(characterID)
		return true, nil
	}
	return h.questService.StartAutoCatch(ctx.Context, characterID, questID), nil
}
