// Chances of a critical growth of the fairy, kept as a table the page of the rates may change while the server runs.
package fairy

import "mcgame-server/internal/domain/rewardbook"

const highestCritPercent = 50

var (
	critColumns = []rewardbook.Field{rewardbook.Number("rate", "Tỉ lệ %", 0, highestCritPercent)}
	critRates   = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_fairy_crit", Title: "Tiểu tiên trưởng thành", Note: "Số ước lượng. Bạo kích lớn chỉ có khi dùng vàng.", Fields: critColumns, Labels: []string{"Bạo kích nhỏ", "Bạo kích lớn"},
	}, 5, 1)
)
