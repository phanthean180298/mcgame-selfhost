// Mail RPCs: showMailP, addMail, setReadDate, takeMail, delMail, delMails.
// addMail has no responder in the client; the answer is the onAddMail callback.
// takeMail carries the second password when the mail asks for a payment.
package mail

import (
	"context"
	"errors"
	"strconv"
	"strings"
	"time"

	appitem "mcgame-server/internal/application/item"
	appmail "mcgame-server/internal/application/mail"
	appmoderation "mcgame-server/internal/application/moderation"
	appsupport "mcgame-server/internal/application/support"
	domainauth "mcgame-server/internal/domain/auth"
	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/infrastructure/rtmp"
	chathandler "mcgame-server/internal/presentation/rtmp/handlers/chat"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

const (
	textOnlyMessage    = "Thư của người chơi hiện chỉ gửi được chữ, không kèm tiền hoặc vật phẩm."
	supportOnlyMessage = "Thư gửi quản trò không kèm được tiền hoặc vật phẩm."
)

var refusalMessages = map[error]string{
	appmail.ErrSelf:        "Không thể tự gửi thư cho mình!",
	appmail.ErrBlocked:     "Người này không nhận thư của bạn.",
	appmail.ErrDailyLimit:  "Hôm nay bạn đã gửi quá nhiều thư, hãy thử lại ngày mai.",
	appmail.ErrInvalidText: "Thư trống hoặc quá dài (tiêu đề 50 ký tự, nội dung 500 ký tự).",
	appmail.ErrGone:        "Thư này không còn nữa.",
	appmail.ErrInvalidGift: "Lỗi số vàng điền vào!",
	appmail.ErrNothingSent: "Thư thu phí phải kèm vật phẩm, pet hoặc tiền.",
	appmail.ErrPayment:     "Đây là thư thu phí, hãy xác nhận trả tiền để nhận.",
	grant.ErrBagFull:       "Bạn không có đủ chỗ trống trong túi đồ!",
	grant.ErrPetsFull:      "Bạn không có đủ chỗ trống trong túi pet!",
	grant.ErrTooPoor:       "Bạn không có đủ tiền!",
	grant.ErrItemBound:     "Vật phẩm đã khóa không thể gửi qua thư.",
	grant.ErrItemChanged:   "Vật phẩm hoặc pet này vừa thay đổi, hãy đặt lại rồi gửi.",
}

const failedMessage = "Hệ thống thư đang bận, hãy thử lại sau."

type Moderator interface {
	CheckMute(ctx context.Context, accountID string) error
	MaskText(text string) string
}

type SupportDesk interface {
	Ask(ctx context.Context, characterID int64, text string) error
}

type Handler struct {
	moderator   Moderator
	supportDesk SupportDesk
	mails       *appmail.Service
	items       *appitem.Service
	accountRepo domainauth.AccountRepository
	server      *rtmp.Server
	pets        PetBook
	isEnabled   func(name string) bool
	logger      *zap.Logger
}

func NewHandler(mails *appmail.Service, items *appitem.Service, accountRepo domainauth.AccountRepository, server *rtmp.Server, logger *zap.Logger) *Handler {
	return &Handler{mails: mails, items: items, accountRepo: accountRepo, server: server, logger: logger}
}

func (h *Handler) SetModeration(moderator Moderator, desk SupportDesk) {
	h.moderator = moderator
	h.supportDesk = desk
}

func (h *Handler) RegisterHandlers(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("showMailP", h.ShowMailP)
	dispatcher.Register("addMail", h.AddMail)
	dispatcher.Register("setReadDate", h.SetReadDate)
	dispatcher.Register("takeMail", h.TakeMail)
	dispatcher.Register("delMail", h.DelMail)
	dispatcher.Register("delMails", h.DelMails)
}

func (h *Handler) ShowMailP(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	mails, err := h.mails.List(ctx.Context, characterID(ctx))
	if err != nil {
		h.refuse(ctx, "showMailP", err)
		return nil, nil
	}
	return map[string]interface{}{
		"mailList":    h.toClientList(ctx.Context, mails),
		"currentTime": float64(time.Now().UnixMilli()),
	}, nil
}

func (h *Handler) AddMail(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 3 {
		return nil, nil
	}
	recipient, okName := args[0].(string)
	payload := rtmputils.NormalizeAMFMap(args[1])
	password, okPassword := args[2].(string)
	if !okName || !okPassword || payload == nil {
		h.refuse(ctx, "addMail", appmail.ErrInvalidText)
		return nil, nil
	}
	parcel, err := parseParcel(payload)
	if err != nil {
		h.refuse(ctx, "addMail", err)
		return nil, nil
	}
	if !h.maySend(parcel) {
		h.redMessage(ctx, textOnlyMessage)
		return nil, nil
	}
	if err := rtmputils.VerifySecondaryPassword(ctx.Context, h.accountRepo, ctx.AccountID, password); err != nil {
		_ = rtmputils.NotifySecondaryPasswordFailure(ctx.Connection)
		return nil, nil
	}
	_ = rtmputils.CacheSecondaryPassword(ctx.Connection, password)

	subject, _ := payload["subject"].(string)
	text, _ := payload["text"].(string)
	if h.supportDesk != nil && appsupport.IsMailbox(recipient) {
		if parcel != (appmail.Parcel{}) {
			h.redMessage(ctx, supportOnlyMessage)
			return nil, nil
		}
		err := h.supportDesk.Ask(ctx.Context, characterID(ctx), strings.TrimSpace(subject+"\n"+text))
		h.redMessage(ctx, chathandler.SupportNotice(err))
		return nil, nil
	}
	if h.moderator != nil {
		if err := h.moderator.CheckMute(ctx.Context, ctx.AccountID); err != nil {
			h.refuseMuted(ctx, err)
			return nil, nil
		}
		subject, text = h.moderator.MaskText(subject), h.moderator.MaskText(text)
	}
	sent, err := h.sendMail(ctx, recipient, subject, text, parcel)
	switch {
	case errors.Is(err, appmail.ErrNoRecipient):
		h.send(ctx, "onAddMail", map[string]interface{}{"id": float64(-1), "type": "noSuchReceiver"})
	case errors.Is(err, appmail.ErrMailboxFull):
		h.send(ctx, "onAddMail", map[string]interface{}{"id": float64(-1), "type": "overMaxMail"})
	case err != nil:
		h.refuse(ctx, "addMail", err)
	default:
		h.send(ctx, "onAddMail", map[string]interface{}{
			"id":           float64(sent.MailID),
			"senderId":     float64(characterID(ctx)),
			"receiverId":   float64(sent.RecipientID),
			"receiverName": sent.RecipientName,
		})
	}
	return nil, nil
}

func (h *Handler) SetReadDate(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	id, ok := firstMailID(args)
	if !ok {
		return nil, nil
	}
	readAt, err := h.mails.MarkRead(ctx.Context, characterID(ctx), id)
	if err != nil {
		h.logFailure("setReadDate", err)
		return nil, nil
	}
	return map[string]interface{}{"id": float64(id), "newDate": float64(readAt.UnixMilli())}, nil
}

func (h *Handler) TakeMail(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	id, ok := firstMailID(args)
	if !ok {
		return float64(0), nil
	}
	mayPay := false
	if len(args) > 1 {
		password, _ := args[1].(string)
		if err := rtmputils.VerifySecondaryPassword(ctx.Context, h.accountRepo, ctx.AccountID, password); err != nil {
			_ = rtmputils.NotifySecondaryPasswordFailure(ctx.Connection)
			return float64(0), nil
		}
		mayPay = true
	}
	mail, outcome, err := h.mails.Claim(ctx.Context, characterID(ctx), id, mayPay)
	if errors.Is(err, appmail.ErrClaimed) {
		return float64(id), nil
	}
	if err != nil {
		h.refuse(ctx, "takeMail", err)
		return float64(0), nil
	}
	h.showClaimed(ctx, mail, outcome)
	return float64(id), nil
}

func (h *Handler) DelMail(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	id, ok := firstMailID(args)
	if !ok {
		return float64(0), nil
	}
	deleted, err := h.mails.Delete(ctx.Context, characterID(ctx), []int64{id})
	if err != nil || len(deleted) == 0 {
		h.refuse(ctx, "delMail", errors.Join(appmail.ErrGone, err))
		return float64(0), nil
	}
	return float64(id), nil
}

func (h *Handler) DelMails(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) == 0 {
		return nil, nil
	}
	ids := parseMailIDs(args[0])
	deleted, err := h.mails.Delete(ctx.Context, characterID(ctx), ids)
	if err != nil {
		h.refuse(ctx, "delMails", err)
		return nil, nil
	}
	result := make([]interface{}, 0, len(deleted))
	for _, id := range deleted {
		result = append(result, float64(id))
	}
	return result, nil
}

func (h *Handler) IsOnline(id int64) bool {
	return h.server.IsCharacterOnline(strconv.FormatInt(id, 10))
}

func (h *Handler) NotifyMail(mail *appmail.Mail) {
	conn := h.server.GetConnectionByCharacterID(strconv.FormatInt(mail.RecipientID, 10))
	if conn == nil {
		return
	}
	if err := conn.SendCallback("onAddMail", h.describe(context.Background(), mail)); err != nil {
		h.logFailure("onAddMail", err)
	}
}

func (h *Handler) refuse(ctx *rtmp.RPCContext, method string, err error) {
	var refusal grant.Refusal
	if errors.As(err, &refusal) {
		h.redMessage(ctx, refusal.Error())
		return
	}
	for known, message := range refusalMessages {
		if errors.Is(err, known) {
			h.redMessage(ctx, message)
			return
		}
	}
	h.logFailure(method, err)
	h.redMessage(ctx, failedMessage)
}

func (h *Handler) refuseMuted(ctx *rtmp.RPCContext, err error) {
	var muted *appmoderation.MutedError
	if errors.As(err, &muted) {
		h.redMessage(ctx, chathandler.MutedNotice(muted))
		return
	}
	h.refuse(ctx, "addMail", err)
}

func (h *Handler) redMessage(ctx *rtmp.RPCContext, message string) {
	h.send(ctx, "onRedMsg", message)
}

func (h *Handler) send(ctx *rtmp.RPCContext, method string, args ...interface{}) {
	if ctx.Connection == nil {
		return
	}
	if err := ctx.Connection.SendCallback(method, args...); err != nil {
		h.logFailure(method, err)
	}
}

func (h *Handler) logFailure(method string, err error) {
	if appmail.IsRefusal(err) || errors.Is(err, context.Canceled) {
		return
	}
	h.logger.Error("Mail call failed", zap.String("method", method), zap.Error(err))
}

func characterID(ctx *rtmp.RPCContext) int64 {
	id, _ := strconv.ParseInt(ctx.CharacterID, 10, 64)
	return id
}

func firstMailID(args []interface{}) (int64, bool) {
	if len(args) == 0 {
		return 0, false
	}
	return parseMailID(args[0])
}
