// Clearing a magic estate slot on the owner's request.
package farm

import (
	"errors"
	"strconv"

	appfarm "mcgame-server/internal/application/farm"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

func (h *Handler) ClearMineral(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if h.magicEstateService == nil {
		return nil, pkgerrors.ErrSystemError
	}
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	slotID, ok := FindFirstIntArg(args)
	if !ok || slotID <= 0 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	err = h.magicEstateService.ClearMineral(ctx.Context, characterID, slotID)
	if errors.Is(err, appfarm.ErrMagicEstateSlotCoolingDown) {
		return nil, ctx.Connection.SendCallback("onMidNote", "Đất đang trong thời gian chờ, chưa thể dọn.")
	}
	if err != nil {
		return nil, err
	}
	return nil, ctx.Connection.SendCallback("onDelMineral", slotID)
}
