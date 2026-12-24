// Open-sourced by BaoLT

// SpeedUpStarLvUp RPC handler.
// Args: starType (int), useAll (bool), quantity (int), itemID (int64).
// Every shard takes five minutes off the running upgrade.
// Response: {"d": starsStateMap, "n": itemsConsumed} per onSpeedUpStarLvUp.
package star

import (
	appstar "mcgame-server/internal/application/star"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

func (h *Handler) SpeedUpStarLvUp(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	h.logger.Info("SpeedUpStarLvUp called",
		zap.Uint32("conn_id", ctx.ConnID),
		zap.String("character_id", ctx.CharacterID),
		zap.Any("args", args))

	if h.service == nil {
		return errResponse("star service not configured"), nil
	}
	if len(args) < 4 {
		return errResponse("missing arguments"), nil
	}
	starType, err := parseIntArg(args[0])
	if err != nil {
		return errResponse("invalid starType argument"), nil
	}
	charID, ok := characterID(ctx)
	if !ok {
		return errResponse("invalid character id"), nil
	}

	quantity, err := parseIntArg(args[2])
	if err != nil {
		return errResponse("invalid quantity argument"), nil
	}

	state, used, err := h.service.SpeedUp(ctx.Context, charID, appstar.SpeedUpRequest{
		StarType: starType,
		UseAll:   parseBoolArg(args[1]),
		Quantity: quantity,
		ItemID:   parseInt64Arg(args[3]),
	})
	if err != nil {
		h.logServiceError("speedUpStarLvUp", ctx, err)
		return false, nil
	}
	return map[string]interface{}{
		"d": appstar.StateToWire(state),
		"n": used,
	}, nil
}
