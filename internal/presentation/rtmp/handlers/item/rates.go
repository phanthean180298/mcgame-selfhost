// Chances of made equipment and of mixing materials and gems, kept as tables the page of the rates may change while
// the server runs. The four buckets of made equipment are green, blue, purple and orange.
package item

import "mcgame-server/internal/domain/rewardbook"

const craftLowestLevel = 2

var (
	craftKeys    = [4]string{"green", "blue", "purple", "orange"}
	craftColumns = rewardbook.Percents(craftKeys[:], []string{"Xanh lá %", "Xanh dương %", "Tím %", "Cam %"})
	craftRates   = rewardbook.New(rewardbook.Table{
		Key: "rate_craft", Group: rewardbook.GroupRate, Title: "Chế tạo trang bị", Fields: craftColumns, Total: 100,
		Note:   "Theo bản gốc. Tính theo nguyên liệu cấp thấp nhất đã bỏ vào.",
		Labels: []string{"Nguyên liệu cấp 2", "Nguyên liệu cấp 3", "Nguyên liệu cấp 4", "Nguyên liệu cấp 5", "Nguyên liệu cấp 6"},
		Rows:   rewardbook.Rows(craftColumns, []float64{100, 0, 0, 0}, []float64{0, 100, 0, 0}, []float64{0, 0, 100, 0}, []float64{0, 0, 95, 5}, []float64{0, 0, 0, 100}),
	})
	composeRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_compose", Title: "Ghép nguyên liệu và bảo thạch", Shown: true, Labels: []string{"Mỗi viên bỏ vào", "Mỗi nguyên liệu tím"},
		Note: "Theo bản gốc. Bỏ vào 2 tới 5 viên, tỉ lệ cộng lại theo số viên. Nguyên liệu tím cộng thêm theo quyền VIP.",
	}, 20, 6)
)

func craftPreviewRatesForMaterialLevel(level int) (craftPreviewRates, bool) {
	at := level - craftLowestLevel
	if at < 0 || at >= len(craftRates.Rows()) {
		return craftPreviewRates{}, false
	}
	row, rates := craftRates.Row(at), craftPreviewRates{}
	for i, key := range craftKeys {
		rates[i] = row.Int(key)
	}
	return rates, true
}

func composeRate(pieces int) float64 { return min(100, float64(pieces*composeRates.Rate(0))) }

func composePurpleRate(pieces int) float64 { return float64(pieces * composeRates.Rate(1)) }
