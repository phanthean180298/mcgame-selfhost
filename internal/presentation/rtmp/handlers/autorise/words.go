// Why a feature cannot be raised now, in the words the player reads.
package autorise

import (
	"errors"

	appautorise "mcgame-server/internal/application/autorise"
	"mcgame-server/internal/application/awaken"
	"mcgame-server/internal/application/fairy"
	"mcgame-server/internal/application/monsterheart"
	"mcgame-server/internal/application/pet"
	"mcgame-server/internal/application/pettalent"
	"mcgame-server/internal/application/prabuff"
)

const otherReason = "Chưa đủ điều kiện để thăng tiếp."

var reasons = []struct {
	err   error
	words string
}{
	{awaken.ErrReqLevelNotMet, "Chưa đủ cấp nhân vật để giác ngộ tiếp."},
	{awaken.ErrInsufficientMoney, "Không đủ bạc để giác ngộ tiếp."},
	{prabuff.ErrRankTooLow, "Chưa đủ quân hàm để nạp năng lượng cho bí trận này."},
	{pettalent.ErrLevelTooLow, "Cấp nhân vật chưa đủ để thăng tiếp ô thiên phú."},
	{pettalent.ErrSlotLocked, "Ô khảm chưa mở khóa."},
	{fairy.ErrNoCultivations, "Đã hết lượt nuôi dưỡng hôm nay."},
	{fairy.ErrFairyMissing, "Không tìm thấy tinh linh."},
	{monsterheart.ErrTopLevel, "Đã đạt cấp cao nhất."},
	{pet.ErrCannotEvolve, "Pet này chưa thể Vũ Hóa."},
	{appautorise.ErrOverpaid, "Giá vừa thay đổi nên game đã dừng lại."},
}

func wordsOf(err error) string {
	if err == nil {
		return ""
	}
	for _, reason := range reasons {
		if errors.Is(err, reason.err) {
			return reason.words
		}
	}
	return otherReason
}
