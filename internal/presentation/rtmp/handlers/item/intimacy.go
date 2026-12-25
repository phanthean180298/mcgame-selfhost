// Roses and chocolate raise the intimacy between two players: 60 for a single one, 660 for a bunch or a box,
// as the item texts say. Roses only go to the other sex. The number lives in the friend list, so the other one
// must be a friend of the giver; a married couple's own number, which the couple ranking uses, grows with it.
package item

import (
	"context"
	"fmt"
	"strconv"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	intimacyNotFriend = "Hãy kết bạn với người này trước khi tặng quà."
	intimacySameSex   = "Hoa hồng chỉ tặng được cho người khác giới."
	intimacyFailed    = "Chưa tặng được, vật phẩm đã được trả lại."
	intimacyRaised    = "Bạn và %s có điểm thân mật tăng lên: %d"
)

type intimacyGift struct {
	amount   int
	otherSex bool
}

var intimacyGifts = map[int]intimacyGift{
	1302: {amount: 60},
	1315: {amount: 660},
	1303: {amount: 60, otherSex: true},
	32:   {amount: 660, otherSex: true},
}

type IntimacyStore interface {
	AddIntimacy(ctx context.Context, fromID, toID int64, amount int) (total int, isFriend bool, err error)
}

func (h *Handler) SetIntimacyStore(store IntimacyStore) {
	h.intimacy = store
}

func (h *Handler) UseIntimacyItem(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 3 || h.intimacy == nil {
		return nil, h.tell(ctx, friendNoItem)
	}
	name, count, ok := parseTargetQuantityArgs(args)
	templateID, okID := parseFlexibleInt64(args[2])
	gift, known := intimacyGifts[int(templateID)]
	if !ok || !okID || !known {
		return nil, h.tell(ctx, friendNoItem)
	}
	characterID, err := currentItemCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	giver, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	receiver, err := h.resolveTargetCharacter(ctx, name)
	if err != nil || receiver == nil || receiver.ID == characterID {
		return nil, h.tell(ctx, friendUnknown)
	}
	if gift.otherSex && giver.Gender == receiver.Gender {
		return nil, h.tell(ctx, intimacySameSex)
	}
	if _, isFriend, err := h.intimacy.AddIntimacy(ctx.Context, giver.ID, receiver.ID, 0); err != nil || !isFriend {
		return nil, h.tell(ctx, intimacyNotFriend)
	}
	return nil, h.giveIntimacy(ctx, giver, receiver, int(templateID), count, gift.amount*count)
}

func (h *Handler) giveIntimacy(ctx *rtmp.RPCContext, giver, receiver *domainchar.Character, templateID, count, amount int) error {
	source, err := h.findBagItemByTemplateID(ctx, giver.ID, templateID)
	if err != nil {
		return err
	}
	if source == nil || source.StackCount < count {
		return h.tell(ctx, friendNoItem)
	}
	taken, err := h.itemService.ConsumeItemsByTemplateID(ctx.Context, giver.ID, templateID, count)
	if err != nil {
		return err
	}
	if !taken {
		return h.tell(ctx, friendNoItem)
	}
	total, isFriend, err := h.intimacy.AddIntimacy(ctx.Context, giver.ID, receiver.ID, amount)
	if err != nil || !isFriend {
		h.logger.Error("Intimacy gift not counted", zap.Int64("character_id", giver.ID), zap.Int64("target_id", receiver.ID), zap.Error(err))
		h.sendStackDeltaCallback(ctx, source, source.StackCount-count)
		return h.returnGift(ctx, giver.ID, source, count)
	}
	h.sendStackDeltaCallback(ctx, source, source.StackCount-count)
	h.logger.Info("Intimacy gift given", zap.Int64("character_id", giver.ID), zap.Int64("target_id", receiver.ID),
		zap.Int("template_id", templateID), zap.Int("count", count), zap.Int("total", total))
	if conn := h.connectionOf(receiver.ID); conn != nil {
		_ = conn.SendCallback("onSystemSay", fmt.Sprintf(intimacyRaised, buildPlayerLink(giver), total))
	}
	return h.tell(ctx, fmt.Sprintf(intimacyRaised, buildPlayerLink(receiver), total))
}

func (h *Handler) returnGift(ctx *rtmp.RPCContext, characterID int64, source *domainitem.Item, count int) error {
	back, err := h.itemService.AddItemWithBind(ctx.Context, characterID, source.TemplateID, source.ItemType, count, source.IsBound)
	if err != nil {
		return err
	}
	_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(back))
	return h.tell(ctx, intimacyFailed)
}

func (h *Handler) connectionOf(characterID int64) *rtmp.Connection {
	if h.lookupConnFn != nil {
		return h.lookupConnFn(strconv.FormatInt(characterID, 10))
	}
	if h.rtmpServer == nil {
		return nil
	}
	return h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(characterID, 10))
}
