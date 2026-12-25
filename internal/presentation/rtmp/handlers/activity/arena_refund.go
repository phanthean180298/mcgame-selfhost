// A sign-up is paid before the fight. When the arena is switched off before the fight begins, everybody who signed up
// gets the silver back by mail. The reference of the mail holds the day and the character, so it is sent once.
package activity

import (
	"context"
	"errors"
	"fmt"

	"mcgame-server/internal/application/dongxuan"
	"mcgame-server/internal/application/mail"

	"go.uber.org/zap"
)

func (h *Handler) returnArenaFees(ctx context.Context, day string) {
	_, _, signed := h.arena.Scores()
	for _, player := range signed {
		if err := h.returnArenaFee(ctx, player.ID, day); err != nil {
			h.logger.Error("arena fee not returned", zap.Int64("character_id", player.ID), zap.String("day", day), zap.Error(err))
		}
	}
}

func (h *Handler) returnArenaFee(ctx context.Context, characterID int64, day string) error {
	if h.prizeMail == nil {
		return errors.New("no mail service")
	}
	_, _, err := h.prizeMail.SendCampaign(ctx, mail.Campaign{
		Reference: fmt.Sprintf("arena-fee:%s:%d", day, characterID),
		Subject:   "Hoàn phí báo danh", Text: "Võ Đài Đông Huyền đã dừng trước giờ thi đấu. Phí báo danh được gửi lại trong thư này.",
		Money: dongxuan.Fee, RecipientIDs: []int64{characterID}, CreatedBy: "server",
	}, false)
	return err
}
