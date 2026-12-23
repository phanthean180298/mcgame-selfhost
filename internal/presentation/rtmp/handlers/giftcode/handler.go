// Gift code RPC: uc(code), sent by the award panel. It has no responder, so the answer is a message.
package giftcode

import (
	"errors"
	"strconv"

	appgiftcode "mcgame-server/internal/application/giftcode"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	redeemedMessage = "Nhận mã thành công! Quà đã được gửi vào hộp thư."
	failedMessage   = "Hệ thống đang bận, hãy thử lại sau."
)

var refusalMessages = map[error]string{
	appgiftcode.ErrUnknown:      "Mã không đúng.",
	appgiftcode.ErrClosed:       "Mã chưa mở hoặc đã hết hạn.",
	appgiftcode.ErrAlreadyUsed:  "Tài khoản của bạn đã nhận quà của mã này.",
	appgiftcode.ErrUsedUp:       "Mã đã hết lượt nhận.",
	appgiftcode.ErrTooManyTries: "Bạn nhập sai quá nhiều lần, hãy thử lại sau một giờ.",
	appgiftcode.ErrBadReward:    "Mã này đang gặp lỗi, hãy báo quản trị viên.",
}

type Handler struct {
	codes  *appgiftcode.Service
	logger *zap.Logger
}

func NewHandler(codes *appgiftcode.Service, logger *zap.Logger) *Handler {
	return &Handler{codes: codes, logger: logger}
}

func (h *Handler) RegisterHandlers(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("uc", h.UseCode)
}

func (h *Handler) UseCode(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil || ctx.AccountID == "" || len(args) == 0 {
		return nil, nil
	}
	code, _ := args[0].(string)
	message := h.answer(h.codes.Redeem(ctx.Context, ctx.AccountID, characterID, code))
	if ctx.Connection == nil {
		return nil, nil
	}
	if err := ctx.Connection.SendCallback("onRedMsg", message); err != nil {
		h.logger.Warn("Gift code answer not sent", zap.Error(err))
	}
	return nil, nil
}

func (h *Handler) answer(err error) string {
	if err == nil {
		return redeemedMessage
	}
	for known, message := range refusalMessages {
		if errors.Is(err, known) {
			return message
		}
	}
	h.logger.Error("Gift code call failed", zap.Error(err))
	return failedMessage
}
