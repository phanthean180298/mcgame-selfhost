// Chances of catching a pet and of finding what a quest asks for, kept as tables the page of the rates may change
// while the server runs.
package combat

import "mcgame-server/internal/domain/rewardbook"

const lowestCatchRate = 5

var (
	catchColumns = []rewardbook.Field{rewardbook.Number("rate", "Tỉ lệ %", lowestCatchRate, 100)}
	catchRates   = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_catch", Title: "Bắt pet", Fields: catchColumns, Labels: []string{"Cao nhất", "Pet nhiệm vụ đang cần"},
		Note: "Số ước lượng. Tỉ lệ tăng khi quái mất máu, chia cho độ khó của quái. Bẫy cộng thêm, mồi nhân lên.",
	}, 95, 100)
	questDropColumns = []rewardbook.Field{rewardbook.Number("rate", "Số lần", 1, 100)}
	questDropRates   = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_quest_drop", Title: "Đồ rơi khi đang làm nhiệm vụ", Fields: questDropColumns, Labels: []string{"Món nhiệm vụ đang cần"},
		Note: "Số ước lượng. Tỉ lệ rơi của món đó nhân với số này.",
	}, 5)
)

func maxCatchRate() int { return catchRates.Rate(0) }

func sureCatchRate() int { return catchRates.Rate(1) }

func questItemDropTimes() int { return questDropRates.Rate(0) }
