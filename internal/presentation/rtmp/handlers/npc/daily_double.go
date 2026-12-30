// "Nhận x2 thần tu" and "Nhận exp gấp đôi" of the pay officer in Tiên Lạp Thành. The words are ours: the original
// answers are not in the data.
package npc

import (
	"context"
	"errors"

	appbuff "mcgame-server/internal/application/buff"
	domainbuff "mcgame-server/internal/domain/buff"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	payOfficerNPC     = 186
	doubleSpiritText  = "Bạn đã nhận x2 thần tu trong 1 giờ."
	doubleExpText     = "Bạn và pet đã nhận x2 kinh nghiệm chiến đấu trong 1 giờ."
	doubleTakenText   = "Hôm nay bạn đã nhận rồi, hãy quay lại vào ngày mai."
	longBuffUpdateRPC = "upLongBuff"
)

type DailyDoubles interface {
	TakeDailyDouble(ctx context.Context, characterID int64, double appbuff.DailyDouble) ([]*domainbuff.Buff, error)
	BuildLongBuffPayload(b *domainbuff.Buff) map[string]interface{}
}

func (h *Handler) SetDailyDoubles(doubles DailyDoubles) {
	h.dailyDoubles = doubles
}

func (h *Handler) takeDouble(ctx context.Context, characterID int64, double appbuff.DailyDouble, text string) ([]*domainbuff.Buff, string, error) {
	if h.dailyDoubles == nil {
		return nil, "", pkgerrors.ErrSystemError
	}
	started, err := h.dailyDoubles.TakeDailyDouble(ctx, characterID, double)
	if errors.Is(err, appbuff.ErrDoubleTaken) {
		return nil, doubleTakenText, nil
	}
	if err != nil {
		return nil, "", err
	}
	return started, text, nil
}

func (h *Handler) giveDouble(ctx *rtmp.RPCContext, characterID int64, double appbuff.DailyDouble, text string) error {
	started, answer, err := h.takeDouble(ctx.Context, characterID, double, text)
	if err != nil {
		return err
	}
	for _, buff := range started {
		if err := ctx.Connection.SendCallback(longBuffUpdateRPC, h.dailyDoubles.BuildLongBuffPayload(buff)); err != nil {
			return err
		}
	}
	return ctx.Connection.SendCallback("onNpcMsg", payOfficerNPC, answer)
}
