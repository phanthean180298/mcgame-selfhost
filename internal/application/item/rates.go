// Chances of the workshops of equipment, wings, feathers and pet equipment. The numbers here are those the game
// started with; the page of the rates may put others in their place while the server runs.
package item

import "mcgame-server/internal/domain/rewardbook"

const (
	originalNote = "Theo bản gốc."
	estimateNote = "Số ước lượng, bản gốc không ghi."
)

var (
	starLabels  = []string{"Lên sao 1", "Lên sao 2", "Lên sao 3", "Lên sao 4", "Lên sao 5", "Lên sao 6", "Lên sao 7", "Lên sao 8", "Lên sao 9", "Lên sao 10"}
	starColumns = rewardbook.Percents([]string{"rate", "lucky"}, []string{"Tỉ lệ %", "Khi có buff may mắn %"})
	starRates   = rewardbook.New(rewardbook.Table{
		Key: "rate_star", Group: rewardbook.GroupRate, Title: "Cường hóa sao trang bị", Shown: true, Labels: starLabels, Fields: starColumns,
		Note: originalNote + " Đủ 5 viên đá thì được đúng tỉ lệ này, ít đá hơn thì giảm theo số viên. Từ sao 8 trở lên, thất bại về 0.",
		Rows: rewardbook.Rows(starColumns, []float64{100, 100}, []float64{100, 100}, []float64{90, 100}, []float64{80, 100}, []float64{70, 95},
			[]float64{60, 80}, []float64{50, 70}, []float64{30, 45}, []float64{30, 45}, []float64{30, 45}),
	})
	prefixKeys    = []string{"first", "second", "third", "fourth", "best"}
	prefixColumns = rewardbook.Percents(prefixKeys, []string{"Tiền tố 1 %", "Tiền tố 2 %", "Tiền tố 3 %", "Tiền tố 4 %", "Cao nhất %"})
	prefixRates   = rewardbook.New(rewardbook.Table{
		Key: "rate_refine_prefix", Group: rewardbook.GroupRate, Title: "Tiền tố khi tinh luyện trang bị", Labels: []string{"Tỉ lệ ra"}, Fields: prefixColumns, Total: 100,
		Note: estimateNote, Rows: rewardbook.Rows(prefixColumns, []float64{22, 22, 22, 22, 12}),
	})
	wingRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_wing", Title: "Dung hợp cánh", Shown: true, Note: originalNote + " Mỗi cánh khác loại bỏ vào trừ 5%.", Labels: []string{"Cánh trắng", "Cánh xanh lá", "Cánh xanh dương", "Cánh tím"},
	}, 100, 80, 50, 30)
	wingSeniorBlue = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_wing_senior_blue", Title: "Dung hợp cánh cao cấp, xanh dương", Shown: true, Note: originalNote, Labels: materialLabels(wingJoinCount, 7),
	}, 50, 53, 58, 65, 74, 85, 100)
	wingSeniorPurple = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_wing_senior_purple", Title: "Dung hợp cánh cao cấp, tím", Shown: true, Note: originalNote, Labels: materialLabels(wingJoinCount, 13),
	}, 30, 33, 36, 40, 44, 49, 54, 60, 66, 73, 81, 90, 100)
	featherUpgradeRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_feather", Title: "Tiến hóa lông vũ", Shown: true, Note: originalNote + " Mỗi đá may mắn cộng 5%.", Labels: []string{"Lông trắng", "Lông xanh lá", "Lông xanh dương", "Lông tím"},
	}, 100, 90, 75, 55)
	featherMixRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_feather_mix", Title: "Pha chế lông vũ", Shown: true, Note: originalNote + " Mỗi đá may mắn cộng 10%.", Labels: []string{"Ra lông 2 thuộc tính", "Ra lông 3 thuộc tính"},
	}, 60, 30)
	petColorRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_pet_equip_color", Title: "Nâng màu trang bị pet", Shown: true, Note: originalNote, Labels: []string{"Từ trắng", "Từ xanh lá", "Từ xanh dương", "Từ tím"},
	}, 80, 50, 30, 20)
	spiritFullRate = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_spirit_full", Title: "Kỳ Linh", Note: estimateNote, Labels: []string{"Dòng ra đúng giá trị cao nhất"},
	}, 2)
)

func materialLabels(first, count int) []string {
	return rewardbook.CountLabels("nguyên liệu", first, count)
}

func featherUpgradeRate(color int) (int, bool) {
	return featherUpgradeRates.Rate(color), color >= 0 && color < len(featherUpgradeRates.Rows())
}

func featherMixRate(props int) (int, bool) {
	return featherMixRates.Rate(props - 2), props == 2 || props == 3
}

func wingSeniorRate(color, index int) (int, bool) {
	book := map[int]*rewardbook.Book{2: wingSeniorBlue, 3: wingSeniorPurple}[color]
	if book == nil || index < 0 || index >= len(book.Rows()) {
		return 0, false
	}
	return book.Rate(index), true
}
