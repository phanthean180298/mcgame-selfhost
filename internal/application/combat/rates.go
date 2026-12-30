// Chances of catching a pet and of finding what a quest asks for, kept as tables the page of the rates may change
// while the server runs.
package combat

import "mcgame-server/internal/domain/rewardbook"

const lowestCatchRate = 5

var (
	catchColumns = []rewardbook.Field{rewardbook.Number("rate", "Tỉ lệ %", lowestCatchRate, 100)}
	catchRates   = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_catch", Title: "Bắt pet", Fields: catchColumns, Labels: []string{"Cao nhất", "Pet nhiệm vụ đang cần"},
		Note: "Số ước lượng, bản gốc không ghi.\n" +
			"Cao nhất: dù quái yếu và có đồ hỗ trợ, tỉ lệ bắt không vượt số này, tính bằng %.\n" +
			"Pet nhiệm vụ đang cần: tỉ lệ dùng thẳng khi người chơi đang có nhiệm vụ bắt đúng loại đó, không tính máu và độ khó.\n" +
			"Cách tính lần bắt thường: 20, cộng tối đa 65 theo phần máu quái đã mất, cộng hoặc trừ theo chênh cấp, rồi chia cho độ khó của quái. Bẫy giảm độ khó và cộng thêm, mồi nhân lên.\n" +
			"Ví dụ: cùng cấp, quái còn 20% máu, độ khó 2: (20 + 52) : 2 = 36%.",
	}, 95, 100)
	questDropColumns = []rewardbook.Field{rewardbook.Number("rate", "Số lần", 1, 100)}
	questDropRates   = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_quest_drop", Title: "Đồ rơi khi đang làm nhiệm vụ", Fields: questDropColumns, Labels: []string{"Món nhiệm vụ đang cần"},
		Note: "Số ước lượng, bản gốc không ghi.\n" +
			"Khi người chơi đang cần món đó cho nhiệm vụ, tỉ lệ rơi của món được nhân với số này. Đơn vị là số lần, không phải %. Áp dụng cho cả quái và boss.\n" +
			"Kết quả cao nhất là 100%. Ghi 1 thì nhiệm vụ không giúp gì thêm.\n" +
			"Ví dụ: món rơi 4%, ghi 5 thì khi làm nhiệm vụ rơi 20%.",
	}, 5)
)

func maxCatchRate() int { return catchRates.Rate(0) }

func sureCatchRate() int { return catchRates.Rate(1) }

func questItemDropTimes() int { return questDropRates.Rate(0) }
