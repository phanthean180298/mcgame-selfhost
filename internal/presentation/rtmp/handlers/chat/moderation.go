// Checks run on every chat message before anyone else sees it: support commands, mutes, markup,
// banned words, and the price of the two server-wide channels. The world channel is free once
// every five minutes, as the client tells the player; otherwise it costs a Loa.
package chat

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	appmoderation "mcgame-server/internal/application/moderation"
	appsupport "mcgame-server/internal/application/support"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	headlineSpeakerID = 2297
	freeWorldDelay    = 5 * time.Minute
)

type Moderator interface {
	CleanMessage(ctx context.Context, accountID, raw string) (string, error)
}

type SupportDesk interface {
	FromChat(ctx context.Context, characterID int64, raw string) (handled bool, err error)
	Ask(ctx context.Context, characterID int64, text string) error
}

func (h *Handler) SetModeration(moderator Moderator, desk SupportDesk) {
	h.moderator = moderator
	h.supportDesk = desk
}

func (h *Handler) approveMessage(ctx *rtmp.RPCContext, raw string) (string, bool) {
	if h.moderator == nil {
		return raw, true
	}
	message, err := h.moderator.CleanMessage(ctx.Context, ctx.AccountID, raw)
	if err == nil {
		return message, message != ""
	}
	var muted *appmoderation.MutedError
	switch {
	case errors.As(err, &muted):
		h.notice(ctx, MutedNotice(muted))
	case errors.Is(err, appmoderation.ErrTooLong):
		h.notice(ctx, "Tin nhắn quá dài.")
	default:
		h.logger.Error("Chat message not checked, it was not sent", zap.Error(err))
		h.notice(ctx, "Kênh chat đang bận, hãy thử lại.")
	}
	return "", false
}

func MutedNotice(muted *appmoderation.MutedError) string {
	return fmt.Sprintf("Bạn đang bị khóa chat đến %s. Lý do: %s", muted.Until.Local().Format("15:04 02/01/2006"), muted.Reason)
}

func (h *Handler) handleSupportCommand(ctx *rtmp.RPCContext, characterID int64, message string) bool {
	if h.supportDesk == nil {
		return false
	}
	handled, err := h.supportDesk.FromChat(ctx.Context, characterID, message)
	if handled {
		h.notice(ctx, SupportNotice(err))
		h.logSupportFailure(err)
	}
	return handled
}

func SupportNotice(err error) string {
	switch {
	case err == nil:
		return "Đã gửi tới GM. Trả lời sẽ về hộp thư của bạn."
	case errors.Is(err, appsupport.ErrEmpty):
		return "Cú pháp: /gm <nội dung> hoặc /baocao <tên người chơi> <lý do>"
	case errors.Is(err, appsupport.ErrNoTarget):
		return "Không tìm thấy người chơi cần báo cáo."
	case errors.Is(err, appsupport.ErrTooMany):
		return "Bạn có quá nhiều yêu cầu, hãy đợi GM trả lời."
	default:
		return "Chưa gửi được tới GM, hãy thử lại sau."
	}
}

func (h *Handler) logSupportFailure(err error) {
	if err == nil || errors.Is(err, appsupport.ErrEmpty) || errors.Is(err, appsupport.ErrNoTarget) || errors.Is(err, appsupport.ErrTooMany) {
		return
	}
	h.logger.Error("Support request not stored", zap.Error(err))
}

func (h *Handler) payForChannel(ctx *rtmp.RPCContext, channelID int, char *domainchar.Character) (bool, error) {
	switch channelID {
	case ChatChannelGlobal:
		if h.takeFreeWorldMessage(char.ID, time.Now()) {
			return true, nil
		}
		return h.consumeSpeaker(ctx, char, ITEM_SPEAKER_ID, "Bạn cần có Loa, hoặc đợi 5 phút giữa hai lần chat thế giới miễn phí.")
	case ChatChannelTop:
		return h.consumeSpeaker(ctx, char, headlineSpeakerID, "Bạn cần có Loa tiêu điểm để chat kênh này!")
	default:
		return true, nil
	}
}

func (h *Handler) takeFreeWorldMessage(characterID int64, now time.Time) bool {
	h.freeWorldMu.Lock()
	defer h.freeWorldMu.Unlock()
	if last, used := h.freeWorldAt[characterID]; used && now.Sub(last) < freeWorldDelay {
		return false
	}
	for id, last := range h.freeWorldAt {
		if now.Sub(last) >= freeWorldDelay {
			delete(h.freeWorldAt, id)
		}
	}
	h.freeWorldAt[characterID] = now
	return true
}

func (h *Handler) consumeSpeaker(ctx *rtmp.RPCContext, char *domainchar.Character, templateID int, missing string) (bool, error) {
	inventory, err := h.itemService.GetInventory(ctx.Context, char.ID)
	if err != nil {
		return false, fmt.Errorf("find speaker: %w", err)
	}
	var speaker *item.Item
	for _, owned := range inventory {
		if owned.TemplateID == templateID && owned.SlotType == item.SlotTypeBag {
			speaker = owned
			break
		}
	}
	if speaker == nil {
		h.notice(ctx, missing)
		return false, nil
	}
	used, _, err := h.itemService.ConsumeItemStackByID(ctx.Context, char.ID, speaker.ID, 1)
	if err != nil {
		h.logger.Warn("Speaker not used", zap.Int64("character_id", char.ID), zap.Error(err))
		h.notice(ctx, "Lỗi sử dụng Loa!")
		return false, nil
	}
	if used.StackCount <= 0 {
		_ = h.sendCallback(ctx.Connection, "onDelCharactorSlot", float64(used.ID), used.CalculateSID())
	} else {
		_ = h.sendCallback(ctx.Connection, "onAddCharactorSlot", used.ToDTO())
	}
	return true, nil
}

func (h *Handler) ChatGM(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) == 0 || h.supportDesk == nil {
		return nil, nil
	}
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	message, _ := args[0].(string)
	err = h.supportDesk.Ask(ctx.Context, characterID, appmoderation.PlainText(message))
	h.notice(ctx, SupportNotice(err))
	h.logSupportFailure(err)
	return nil, nil
}

func (h *Handler) notice(ctx *rtmp.RPCContext, text string) {
	if ctx.Connection == nil {
		return
	}
	_ = h.sendCallback(ctx.Connection, "onSystemMidMsgOrNote", strings.TrimSpace(text))
}
