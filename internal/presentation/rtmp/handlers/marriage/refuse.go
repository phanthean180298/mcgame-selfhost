// Open-sourced by BaoLT

// What a player reads when a notice, a proposal or an answer is refused. The first words are the original's.
package marriage

import (
	"errors"

	appmarriage "mcgame-server/internal/application/marriage"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

var refusals = []struct {
	err   error
	words string
}{
	{appmarriage.ErrLevel, "Người chơi cấp độ từ 30 trở lên mới có thể cầu hôn hoặc gửi thông tin tìm người yêu"},
	{appmarriage.ErrSilver, "Tìm người yêu cần trả 1 triệu bạc"},
	{appmarriage.ErrSameSex, "Không thể cầu hôn người cùng giới"},
	{appmarriage.ErrAskedToday, "Trong 1 ngày chỉ có thể cầu hôn 1 người 1 lần"},
	{appmarriage.ErrAskedMany, "Trong 1 ngày chỉ có thể cầu hôn tối đa 5 người"},
	{appmarriage.ErrMarried, "Bạn đã kết hôn"},
	{appmarriage.ErrTaken, "Người này đã kết hôn"},
	{appmarriage.ErrWords, "Hãy điền lời nhắn, tối đa 200 ký tự"},
}

func (h *Handler) refuse(ctx *rtmp.RPCContext, characterID int64, err error) error {
	for _, one := range refusals {
		if errors.Is(err, one.err) {
			return ctx.Connection.SendCallback("onSystemSay", one.words)
		}
	}
	h.logger.Error("marriage request failed", zap.String("method", ctx.Method), zap.Int64("character_id", characterID), zap.Error(err))
	return err
}
