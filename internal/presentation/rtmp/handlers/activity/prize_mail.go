// Open-sourced by BaoLT

// Prizes that are given only once. When the bag has no room, the prize goes to the player's mail instead of
// being lost. Only the refusal for a full bag is answered so, because then nothing was put in the bag yet.
// The reference of a mail is random: the clock of some machines gives two quick prizes the same time.
package activity

import (
	"context"
	"errors"
	"fmt"

	"mcgame-server/internal/application/mail"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"github.com/google/uuid"
	"go.uber.org/zap"
)

const (
	bagFullText   = "Túi đồ đã đầy, không nhận được vật phẩm"
	prizeMailText = "Túi đồ đã đầy, phần thưởng đã được gửi vào hộp thư"
	prizeSubject  = "Phần thưởng"
	prizeText     = "Túi đồ của bạn đã đầy nên phần thưởng được gửi vào thư này."
)

type prizeMailer interface {
	SendCampaign(ctx context.Context, campaign mail.Campaign, toEveryone bool) (int64, bool, error)
}

func (h *Handler) SetPrizeMail(mailer prizeMailer) { h.prizeMail = mailer }

func (h *Handler) giveGameItem(ctx *rtmp.RPCContext, characterID int64, itemID, count int) {
	err := h.addGameItem(ctx, characterID, itemID, count)
	if err == nil {
		return
	}
	text := bagFullText
	if errors.Is(err, pkgerrors.ErrInventoryFull) && h.mailPrize(ctx.Context, characterID, itemID, count) {
		text = prizeMailText
	}
	_ = ctx.Connection.SendCallback("onSystemSay", text)
}

func (h *Handler) mailPrize(ctx context.Context, characterID int64, itemID, count int) bool {
	if h.prizeMail == nil {
		return false
	}
	_, _, err := h.prizeMail.SendCampaign(ctx, mail.Campaign{
		Reference: fmt.Sprintf("prize-%d-%d-%s", characterID, itemID, uuid.NewString()),
		Subject:   prizeSubject, Text: prizeText, TemplateID: itemID, ItemType: domainitem.ItemTypeConsumable,
		StackCount: count, IsBound: true, RecipientIDs: []int64{characterID}, CreatedBy: "server",
	}, false)
	if err != nil {
		h.logger.Error("prize not mailed", zap.Int64("character_id", characterID), zap.Int("item_id", itemID), zap.Int("count", count), zap.Error(err))
	}
	return err == nil
}
