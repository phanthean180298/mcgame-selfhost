// Chances of a critical growth of the fairy, kept as a table the page of the rates may change while the server runs.
package fairy

import "mcgame-server/internal/domain/rewardbook"

const highestCritPercent = 50

var (
	critColumns = []rewardbook.Field{rewardbook.Number("rate", "Tỉ lệ %", 0, highestCritPercent)}
	critRates   = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_fairy_crit", Title: "Tiểu tiên trưởng thành", Note: "Số ước lượng, bản gốc không ghi.\n" +
			"Khả năng một lần nuôi tiểu tiên được bạo kích, tính bằng %. Bạo kích nhỏ được gấp 10 kinh nghiệm, bạo kích lớn được ít nhất đủ để lên cấp kế.\n" +
			"Bạo kích lớn chỉ có khi dùng vàng. Không dùng vàng thì phần của nó cộng vào bạo kích nhỏ.\n" +
			"Ví dụ với 5 và 1: dùng vàng có 5% nhỏ và 1% lớn, không dùng vàng có 6% nhỏ.", Fields: critColumns, Labels: []string{"Bạo kích nhỏ", "Bạo kích lớn"},
	}, 5, 1)
)
