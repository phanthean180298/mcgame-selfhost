// Open-sourced by BaoLT

// Soul Gem (Mệnh Hồn) RPC handlers. Registers the deterministic + exp-pool slot
// operations (openBag, lockSoul, soulLevelUp 1-arg char / 2-arg pet, putInToExp,
// transformExp and transformExpInPanel, single + bulk) plus the acquisition + movement operations in
// acquire_handlers.go (preySoul gacha, exchangeSoul, putSoulToBag single + all,
// openPetSoulBag, and the moveSoul drag-swap). preySoul / putSoulToBag / moveSoul are
// push-style (null responder → SendCallback); exchangeSoul / openPetSoulBag are
// Responder-result (return the result map). Calls run one at a time, since each reads
// and rewrites the whole gem state, and a refusal is shown to the player. See
// internal/application/soul.
package soul

import (
	"context"
	"errors"
	"strconv"
	"sync"

	appsoul "mcgame-server/internal/application/soul"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type Handler struct {
	service        *appsoul.Service
	logger         *zap.Logger
	mu             sync.Mutex
	pets           PetDetailProvider
	sendCallbackFn func(conn *rtmp.Connection, method string, args ...interface{}) error
}

func NewHandler(service *appsoul.Service, logger *zap.Logger) *Handler {
	if logger == nil {
		logger = zap.NewNop()
	}
	return &Handler{service: service, logger: logger}
}

func (h *Handler) sendCallback(conn *rtmp.Connection, method string, args ...interface{}) error {
	if h.sendCallbackFn != nil {
		return h.sendCallbackFn(conn, method, args...)
	}
	return conn.SendCallback(method, args...)
}

func (h *Handler) RegisterHandlers(d *rtmp.RPCDispatcher) {
	d.Register("openBag", h.oneAtATime(h.OpenBag))
	d.Register("lockSoul", h.oneAtATime(h.LockSoul))
	d.Register("soulLevelUp", h.oneAtATime(h.SoulLevelUp))
	d.Register("putInToExp", h.oneAtATime(h.PutInToExp))
	d.Register("transformExp", h.oneAtATime(h.TransformExp))
	d.Register("transformExpInPanel", h.oneAtATime(h.TransformExpInPanel))
	d.Register("preySoul", h.oneAtATime(h.PreySoul))
	d.Register("exchangeSoul", h.oneAtATime(h.ExchangeSoul))
	d.Register("putSoulToBag", h.oneAtATime(h.PutSoulToBag))
	d.Register("openPetSoulBag", h.oneAtATime(h.OpenPetSoulBag))
	d.Register("moveSoul", h.oneAtATime(h.MoveSoul))
}

func (h *Handler) OpenBag(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := charIDFromCtx(ctx)
	if !ok {
		return nil, nil
	}
	index, err := h.service.OpenBag(ctx.Context, charID)
	if err != nil {
		return h.refuse(ctx, err)
	}
	_ = ctx.Connection.SendCallback("onOpenBag", map[string]interface{}{"index": index})
	return nil, nil
}

func (h *Handler) LockSoul(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := charIDFromCtx(ctx)
	if !ok {
		return nil, nil
	}
	if len(args) < 1 {
		return nil, nil
	}
	slot, err := parseIntArg(args[0])
	if err != nil {
		return nil, nil
	}
	locked, err := h.service.LockSoul(ctx.Context, charID, slot)
	if err != nil {
		return h.refuse(ctx, err)
	}
	_ = ctx.Connection.SendCallback("onLockSoul", map[string]interface{}{"index": slot, "lock": locked})
	return nil, nil
}

func (h *Handler) SoulLevelUp(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := charIDFromCtx(ctx)
	if !ok {
		return nil, nil
	}
	if len(args) < 1 {
		return nil, nil
	}
	slot, err := parseIntArg(args[0])
	if err != nil {
		return nil, nil
	}
	if petID, isPet := petIDArg(args); isPet {
		soulData, soulExp, levErr := h.service.SoulLevelUpPet(ctx.Context, charID, petID, slot)
		if levErr != nil {
			return h.refuse(ctx, levErr)
		}
		_ = ctx.Connection.SendCallback("onSoulLevelUp", map[string]interface{}{
			"soulData": soulData,
			"soulExp":  soulExp,
			"pid":      petID,
		})
		h.refreshPet(ctx, charID, petID)
		return nil, nil
	}
	soulData, soulExp, levErr := h.service.SoulLevelUp(ctx.Context, charID, slot)
	if levErr != nil {
		return h.refuse(ctx, levErr)
	}
	_ = ctx.Connection.SendCallback("onSoulLevelUp", map[string]interface{}{
		"soulData": soulData,
		"soulExp":  soulExp,
	})
	return nil, nil
}

func (h *Handler) PutInToExp(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := charIDFromCtx(ctx)
	if !ok {
		return nil, nil
	}
	if len(args) < 2 {
		return nil, nil
	}
	slot, err := parseIntArg(args[0])
	if err != nil {
		return nil, nil
	}
	share, ok := args[1].(float64)
	if !ok {
		return nil, nil
	}
	soulData, soulExp, opErr := h.service.PutInToExp(ctx.Context, charID, slot, share)
	if opErr != nil {
		return h.refuse(ctx, opErr)
	}
	_ = ctx.Connection.SendCallback("onPutInToExp", map[string]interface{}{
		"soulData": soulData,
		"soulExp":  soulExp,
	})
	return nil, nil
}

func (h *Handler) TransformExp(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.dissolve(ctx, args, "onTransformExp", h.service.TransformExp, "onTransAllExp", h.service.TransformAllExp)
}

func (h *Handler) TransformExpInPanel(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.dissolve(ctx, args, "onTransformExpInPanel", h.service.TransformExpInPanel, "onTransAllExpInPanel", h.service.TransformAllExpInPanel)
}

type dissolveFn func(ctx context.Context, charID int64, value int) (map[string]any, error)

func (h *Handler) dissolve(ctx *rtmp.RPCContext, args []interface{}, single string, one dissolveFn, bulk string, many dissolveFn) (interface{}, error) {
	charID, ok := charIDFromCtx(ctx)
	if !ok || len(args) < 1 {
		return nil, nil
	}
	value, err := parseIntArg(args[0])
	if err != nil {
		return nil, nil
	}
	callback, run := single, one
	if boolArg(args, 1) {
		callback, run = bulk, many
	}
	payload, err := run(ctx.Context, charID, value)
	if err != nil {
		return h.refuse(ctx, err)
	}
	_ = h.sendCallback(ctx.Connection, callback, payload)
	return nil, nil
}

func (h *Handler) oneAtATime(fn rtmp.HandlerFunc) rtmp.HandlerFunc {
	return func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
		h.mu.Lock()
		defer h.mu.Unlock()
		return fn(ctx, args)
	}
}

func (h *Handler) refuse(ctx *rtmp.RPCContext, err error) (interface{}, error) {
	_ = h.sendCallback(ctx.Connection, "onSystemMidMsgOrNote", err.Error())
	return rtmp.ErrorToResponse(err), nil
}

func petIDArg(args []interface{}) (int64, bool) {
	if len(args) < 2 {
		return 0, false
	}
	id, err := parseInt64Arg(args[1])
	if err != nil || id <= 0 {
		return 0, false
	}
	return id, true
}

func boolArg(args []interface{}, idx int) bool {
	if idx >= len(args) {
		return false
	}
	switch v := args[idx].(type) {
	case bool:
		return v
	case float64:
		return v != 0
	case int:
		return v != 0
	case string:
		return v == "true" || v == "1"
	}
	return false
}

func parseIntArg(value any) (int, error) {
	switch typed := value.(type) {
	case float64:
		return int(typed), nil
	case int:
		return typed, nil
	case int64:
		return int(typed), nil
	case string:
		return strconv.Atoi(typed)
	}
	return 0, errors.New("unsupported argument type")
}

func parseInt64Arg(value any) (int64, error) {
	switch typed := value.(type) {
	case float64:
		return int64(typed), nil
	case int:
		return int64(typed), nil
	case int64:
		return typed, nil
	case string:
		return strconv.ParseInt(typed, 10, 64)
	}
	return 0, errors.New("unsupported argument type")
}

func charIDFromCtx(ctx *rtmp.RPCContext) (int64, bool) {
	if ctx == nil || ctx.CharacterID == "" {
		return 0, false
	}
	id, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return 0, false
	}
	return id, true
}
