// Donate RPCs: donateState, donateHistory, gg, donateBuy, donateGift.
// gg is the command the original exchange window sends; the other names are ours, the original had none.
// The four calls that change something, or fail, answer {ok, message, state}. New gold and items are pushed
// first with onAddMoney and onAddCharactorSlot, as when a mail is claimed.
package donate

import (
	"context"
	"errors"
	"strconv"

	appdonate "mcgame-server/internal/application/donate"
	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/infrastructure/rtmp"

	"github.com/google/uuid"
	"go.uber.org/zap"
)

const (
	buyArguments     = 4
	exchangedMessage = "Đổi vàng thành công."
	boughtMessage    = "Mua thành công, vật phẩm đã vào túi."
	giftMessage      = "Quà mốc đã được gửi vào hộp thư."
	failedMessage    = "Hệ thống đang bận, hãy thử lại sau."
)

var refusalMessages = map[error]string{
	appdonate.ErrOff:        "Tính năng này đang đóng.",
	appdonate.ErrInvalid:    "Số lượng không hợp lệ.",
	appdonate.ErrNotEnough:  "Số dư không đủ.",
	appdonate.ErrClosed:     "Mục này đã đóng.",
	appdonate.ErrChanged:    "Vật phẩm vừa đổi giá hoặc nội dung, hãy xem lại.",
	appdonate.ErrLimit:      "Tài khoản đã mua hết số lượt cho phép.",
	appdonate.ErrNotReached: "Chưa đạt mốc này.",
	appdonate.ErrClaimed:    "Tài khoản đã nhận quà của mốc này.",
	grant.ErrBagFull:        "Túi đồ không đủ chỗ trống.",
}

type Handler struct {
	donate *appdonate.Service
	items  *appitem.Service
	logger *zap.Logger
}

func NewHandler(donate *appdonate.Service, items *appitem.Service, logger *zap.Logger) *Handler {
	return &Handler{donate: donate, items: items, logger: logger}
}

func (h *Handler) RegisterHandlers(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("donateState", h.State)
	dispatcher.Register("donateHistory", h.History)
	dispatcher.Register("gg", h.Exchange)
	dispatcher.Register("donateBuy", h.Buy)
	dispatcher.Register("donateGift", h.ClaimGift)
}

func (h *Handler) State(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	return h.answer(ctx, "donateState", nil, ""), nil
}

func (h *Handler) History(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	entries, err := h.donate.History(ctx.Context, characterID(ctx))
	if err != nil {
		h.logger.Error("Donate history not read", zap.Error(err))
		return []interface{}{}, nil
	}
	return toHistory(entries), nil
}

func (h *Handler) Exchange(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	coin, ok := integerAt(args, 0)
	if !ok {
		return h.answer(ctx, "gg", appdonate.ErrInvalid, ""), nil
	}
	outcome, gold, err := h.donate.Exchange(ctx.Context, characterID(ctx), coin, requestAt(args, 2))
	if err == nil && outcome != nil {
		h.send(ctx, "onAddMoney", float64(characterID(ctx)), "gold", float64(gold), float64(outcome.Gold))
	}
	return h.answer(ctx, "gg", err, exchangedMessage), nil
}

func (h *Handler) Buy(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	good, okGood := integerAt(args, 0)
	quantity, okQuantity := integerAt(args, 1)
	price, okPrice := integerAt(args, 2)
	if !okGood || !okQuantity || !okPrice || quantity > appdonate.MaxQuantity || len(args) < buyArguments {
		return h.answer(ctx, "donateBuy", appdonate.ErrInvalid, ""), nil
	}
	outcome, err := h.donate.Buy(ctx.Context, appdonate.Purchase{
		CharacterID: characterID(ctx), GoodID: good, Quantity: int(quantity), Price: price, Request: requestAt(args, 3),
	})
	if err == nil && outcome != nil {
		for _, it := range outcome.Items {
			h.send(ctx, "onAddCharactorSlot", h.items.BuildClientItemDTO(it))
		}
	}
	return h.answer(ctx, "donateBuy", err, boughtMessage), nil
}

func (h *Handler) ClaimGift(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	milestone, ok := integerAt(args, 0)
	if !ok {
		return h.answer(ctx, "donateGift", appdonate.ErrInvalid, ""), nil
	}
	err := h.donate.ClaimMilestone(ctx.Context, characterID(ctx), milestone)
	return h.answer(ctx, "donateGift", err, giftMessage), nil
}

func (h *Handler) answer(ctx *rtmp.RPCContext, method string, err error, done string) map[string]interface{} {
	message := done
	if err != nil {
		message = h.refusal(method, err)
	}
	result := map[string]interface{}{"ok": err == nil, "message": message, "state": nil}
	state, stateErr := h.donate.State(ctx.Context, characterID(ctx))
	if stateErr != nil {
		h.logger.Error("Donate state not read", zap.String("method", method), zap.Error(stateErr))
		return result
	}
	result["state"] = toState(state)
	return result
}

func (h *Handler) refusal(method string, err error) string {
	for known, message := range refusalMessages {
		if errors.Is(err, known) {
			return message
		}
	}
	if !errors.Is(err, context.Canceled) {
		h.logger.Error("Donate call failed", zap.String("method", method), zap.Error(err))
	}
	return failedMessage
}

func (h *Handler) send(ctx *rtmp.RPCContext, method string, args ...interface{}) {
	if ctx.Connection == nil {
		return
	}
	if err := ctx.Connection.SendCallback(method, args...); err != nil {
		h.logger.Warn("Donate change not shown to the player", zap.String("callback", method), zap.Error(err))
	}
}

func characterID(ctx *rtmp.RPCContext) int64 {
	id, _ := strconv.ParseInt(ctx.CharacterID, 10, 64)
	return id
}

func requestAt(args []interface{}, at int) string {
	if at >= len(args) || args[at] == nil {
		return uuid.NewString()
	}
	request, _ := args[at].(string)
	return request
}
