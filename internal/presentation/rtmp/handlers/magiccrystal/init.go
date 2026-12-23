// Open-sourced by BaoLT

package magiccrystal

import (
	appmagiccrystal "mcgame-server/internal/application/magiccrystal"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

func (h *Handler) InitMagicCrystalData(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	h.pushPanel(ctx)
	return nil, nil
}

func (h *Handler) pushPanel(ctx *rtmp.RPCContext) {
	if ctx.Connection == nil {
		return
	}
	wire := appmagiccrystal.DefaultInitWire()
	if charID, ok := characterIDFromCtx(ctx); ok && h.service != nil {
		crystals, err := h.service.Load(ctx.Context, charID)
		if err != nil {
			h.logger.Error("magic crystal panel not loaded", zap.Int64("character_id", charID), zap.Error(err))
			return
		}
		wire = appmagiccrystal.CrystalsToInitWire(crystals, "")
	}
	if err := ctx.Connection.SendCallback("onInitMagicCrystalData", wire); err != nil {
		h.logger.Warn("magic crystal panel not sent", zap.Uint32("conn_id", ctx.ConnID), zap.Error(err))
	}
}
