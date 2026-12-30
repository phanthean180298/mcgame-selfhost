// Chances of the colours of a line when a weapon is refined, kept as a table the page of the rates may change while
// the server runs.
package magicweapon

import "mcgame-server/internal/domain/rewardbook"

var (
	lineColorKeys    = [4]string{"first", "second", "third", "best"}
	lineColorColumns = rewardbook.Percents(lineColorKeys[:], []string{"Màu 1 %", "Màu 2 %", "Màu 3 %", "Màu 4, cao nhất %"})
	lineColorRates   = rewardbook.New(rewardbook.Table{
		Key: "rate_weapon_line", Group: rewardbook.GroupRate, Title: "Thần khí, màu dòng khi tẩy luyện", Note: "Số ước lượng, bản gốc không ghi.\n" +
			"Khả năng mỗi dòng của thần khí ra từng màu khi tẩy luyện. Màu càng về sau thì số của dòng càng cao, màu 4 luôn ra đúng số cao nhất.\n" +
			"Đơn vị là %, bốn ô cộng lại phải đúng 100.\n" +
			"Ví dụ: màu 4 ghi 2 thì khoảng 50 dòng mới có 1 dòng đạt cao nhất.", Labels: []string{"Tỉ lệ ra"},
		Fields: lineColorColumns, Total: 100, Rows: rewardbook.Rows(lineColorColumns, []float64{50, 30, 18, 2}),
	})
)
