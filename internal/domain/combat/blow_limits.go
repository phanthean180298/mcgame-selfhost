// Open-sourced by BaoLT

// The most blows a chain can have. Every chain stops at the most blows of its row. A chain chance above "twelfth" allows one
// blow more, one from "thirteenth" on allows two; 0 switches a step off. The owner settled it on 30 December 2026: 100 and 120
// chain both give 11 blows, only more than 120 can bring the twelfth. The thirteenth from 125 is what he remembers of the
// original. The numbers are a reward table of the rates, so the admin page changes them; a fight keeps those it began with.
package combat

import "mcgame-server/internal/domain/rewardbook"

const (
	plainBlowRow   = 0
	growingBlowRow = 1
	mostBlows      = 13
	highestChain   = 999
)

type blowLimit struct {
	most                int
	twelfth, thirteenth float64
}

type blowLimits struct{ plain, growing blowLimit }

var (
	blowFields = []rewardbook.Field{
		rewardbook.Number("most", "Số đòn tối đa", 1, mostBlows),
		rewardbook.Number("twelfth", "Thêm 1 đòn khi liên trên", 0, highestChain),
		rewardbook.Number("thirteenth", "Thêm 2 đòn khi liên từ", 0, highestChain),
	}
	blowRates = rewardbook.New(rewardbook.Table{
		Key: "rate_chain_blows", Group: rewardbook.GroupRate, Title: "Liên: số đòn tối đa",
		Note: "Sau mỗi đòn trúng, liên quyết định có ra đòn tiếp hay không. Bảng này đặt số đòn cao nhất.\n" +
			"Số đòn tối đa: 100 liên hay 120 liên đều dừng ở số này.\n" +
			"Thêm 1 đòn khi liên trên: phải cao hơn số này, bằng đúng thì chưa được. Đặt 0 là tắt.\n" +
			"Thêm 2 đòn khi liên từ: bằng số này là được. Đặt 0 là tắt.\n" +
			"Ví dụ với số ban đầu, Hồng Liên Xung Trảm: 120 liên tối đa 11 đòn, 121 liên 12 đòn, 125 liên 13 đòn.\n" +
			"Dòng đầu dùng cho nhân vật và pet khi đánh thường, khi phản, và cho các chiêu pet liên dài. Dù đổi số nào, không chuỗi đòn nào vượt 13.\n" +
			"Quái và các chiêu khác không đổi. Trận đang đánh giữ số cũ, trận mới dùng số mới.",
		Labels: []string{"Đánh thường, phản, chiêu pet liên dài", "Hồng Liên Xung Trảm"}, Fields: blowFields,
		Rows: rewardbook.Rows(blowFields, []float64{11, 0, 0}, []float64{11, 120, 125}),
	})
)

func blowLimitOf(row int) blowLimit {
	cells := blowRates.Row(row)
	return blowLimit{most: cells.Int("most"), twelfth: cells["twelfth"], thirteenth: cells["thirteenth"]}
}

func currentBlowLimits() *blowLimits {
	return &blowLimits{plain: blowLimitOf(plainBlowRow), growing: blowLimitOf(growingBlowRow)}
}

func (l *blowLimits) orCurrent() *blowLimits {
	if l == nil {
		return currentBlowLimits()
	}
	return l
}

func (l blowLimit) blows(chain float64) int {
	switch {
	case l.thirteenth > 0 && chain >= l.thirteenth:
		return min(l.most+2, mostBlows)
	case l.twelfth > 0 && chain > l.twelfth:
		return min(l.most+1, mostBlows)
	default:
		return l.most
	}
}
