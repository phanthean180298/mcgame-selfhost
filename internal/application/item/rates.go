// Chances of the workshops of equipment, wings, feathers and pet equipment. The numbers here are those the game
// started with; the page of the rates may put others in their place while the server runs.
package item

import (
	"fmt"

	"mcgame-server/internal/domain/rewardbook"
)

var (
	starLabels  = []string{"Lên sao 1", "Lên sao 2", "Lên sao 3", "Lên sao 4", "Lên sao 5", "Lên sao 6", "Lên sao 7", "Lên sao 8", "Lên sao 9", "Lên sao 10"}
	starColumns = rewardbook.Percents([]string{"rate", "lucky"}, []string{"Tỉ lệ %", "Khi có buff may mắn %"})
	starRates   = rewardbook.New(rewardbook.Table{
		Key: "rate_star", Group: rewardbook.GroupRate, Title: "Cường hóa sao trang bị", Shown: true, Labels: starLabels, Fields: starColumns,
		Note: "Theo bản gốc.\n" +
			"Khả năng thành công của một lần cường hóa, tính bằng %. Có buff may mắn thì dùng cột bên phải thay cho cột bên trái.\n" +
			"Bỏ đủ 5 viên đá thì được đúng số này, ít đá hơn thì giảm theo số viên.\n" +
			"Thất bại thì giữ nguyên sao. Riêng đồ đang từ 8 sao trở lên thì về 0 sao.\n" +
			"Ví dụ: lên sao 6 ghi 60. Bỏ 5 viên được 60%, bỏ 3 viên được 36%.",
		Rows: rewardbook.Rows(starColumns, []float64{100, 100}, []float64{100, 100}, []float64{90, 100}, []float64{80, 100}, []float64{70, 95},
			[]float64{60, 80}, []float64{50, 70}, []float64{30, 45}, []float64{30, 45}, []float64{30, 45}),
	})
	prefixKeys    = []string{"first", "second", "third", "fourth", "best"}
	prefixColumns = rewardbook.Percents(prefixKeys, []string{"Tiền tố 1 %", "Tiền tố 2 %", "Tiền tố 3 %", "Tiền tố 4 %", "Cao nhất %"})
	prefixRates   = rewardbook.New(rewardbook.Table{
		Key: "rate_refine_prefix", Group: rewardbook.GroupRate, Title: "Tiền tố khi tinh luyện trang bị", Labels: []string{"Tỉ lệ ra"}, Fields: prefixColumns, Total: 100,
		Note: "Số ước lượng, bản gốc không ghi.\n" +
			"Khi tinh luyện bằng đá cấp 4 (đồ tím) hoặc đá cấp cao nhất (ra đồ cam), món đồ ra một trong 5 tiền tố. Tiền tố càng về sau càng tốt.\n" +
			"Đơn vị là %, năm ô cộng lại phải đúng 100. Đá cấp 5 không dùng bảng này.\n" +
			"Ví dụ: cột cao nhất ghi 12 thì khoảng 12 lần trong 100 lần ra tiền tố tốt nhất.",
		Rows: rewardbook.Rows(prefixColumns, []float64{22, 22, 22, 22, 12}),
	})
	wingRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_wing", Title: "Dung hợp cánh", Shown: true, Note: "Theo bản gốc.\n" +
			"Khả năng thành công khi dung hợp 1 cánh chính với 4 cánh cùng màu, tính bằng %. Dòng là màu của cánh chính.\n" +
			"Mỗi cánh bỏ vào khác loại với cánh chính thì trừ 5.\n" +
			"Ví dụ: cánh tím ghi 30. Cả 4 cánh cùng loại được 30%, có 1 cánh khác loại còn 25%.", Labels: []string{"Cánh trắng", "Cánh xanh lá", "Cánh xanh dương", "Cánh tím"},
	}, 100, 80, 50, 30)
	wingSeniorBlue = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_wing_senior_blue", Title: "Dung hợp cánh cao cấp, xanh dương", Shown: true, Note: "Theo bản gốc.\n" +
			"Khả năng thành công khi cánh chính màu xanh dương, tính bằng %. Bỏ càng nhiều cánh cùng loại, cùng màu thì càng dễ.\n" +
			"Ví dụ: dòng 6 nguyên liệu ghi 58 thì bỏ 6 cánh được 58%.", Labels: materialLabels(wingJoinCount, 7),
	}, 50, 53, 58, 65, 74, 85, 100)
	wingSeniorPurple = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_wing_senior_purple", Title: "Dung hợp cánh cao cấp, tím", Shown: true, Note: "Theo bản gốc.\n" +
			"Khả năng thành công khi cánh chính màu tím, tính bằng %. Bỏ càng nhiều cánh cùng loại, cùng màu thì càng dễ.\n" +
			"Ví dụ: dòng 10 nguyên liệu ghi 54 thì bỏ 10 cánh được 54%.", Labels: materialLabels(wingJoinCount, 13),
	}, 30, 33, 36, 40, 44, 49, 54, 60, 66, 73, 81, 90, 100)
	featherUpgradeRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_feather", Title: "Tiến hóa lông vũ", Shown: true, Note: "Theo bản gốc.\n" +
			"Khả năng thành công khi tiến hóa lông vũ lên bậc kế, tính bằng %. Dòng là màu của lông đang có.\n" +
			"Mỗi đá may mắn cộng 5, cao nhất 100. Hạ số này thì người chơi cần nhiều đá may mắn hơn.\n" +
			"Ví dụ: lông xanh dương ghi 75, thêm 3 đá may mắn được 90%.", Labels: []string{"Lông trắng", "Lông xanh lá", "Lông xanh dương", "Lông tím"},
	}, 100, 90, 75, 55)
	featherMixRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_feather_mix", Title: "Pha chế lông vũ", Shown: true, Note: "Theo bản gốc.\n" +
			"Khả năng thành công khi pha chế ra lông có 2 hoặc 3 thuộc tính, tính bằng %.\n" +
			"Mỗi đá may mắn cộng 10, cao nhất 100.\n" +
			"Ví dụ: lông 2 thuộc tính ghi 60, thêm 2 đá may mắn được 80%.", Labels: []string{"Ra lông 2 thuộc tính", "Ra lông 3 thuộc tính"},
	}, 60, 30)
	petColorRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_pet_equip_color", Title: "Nâng màu trang bị pet", Shown: true, Note: "Theo bản gốc.\n" +
			"Khả năng trang bị pet lên màu kế tiếp trong một lần nâng, tính bằng %. Dòng là màu đang có.\n" +
			"Ví dụ: dòng Từ tím ghi 20 thì trung bình 5 lần mới lên cam được 1 lần.", Labels: []string{"Từ trắng", "Từ xanh lá", "Từ xanh dương", "Từ tím"},
	}, 80, 50, 30, 20)
	sublimeRates    = newSublimeRates("rate_sublime", "Thăng Hoa trang bị", "trang bị")
	sublimePetRates = newSublimeRates("rate_sublime_pet", "Thăng Hoa trang bị pet", "trang bị pet")
	spiritFullRate  = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_spirit_full", Title: "Kỳ Linh", Note: "Số ước lượng, bản gốc không ghi.\n" +
			"Khả năng một dòng Kỳ Linh ra đúng giá trị cao nhất của nó, tính bằng %. Mỗi dòng quay riêng.\n" +
			"Không trúng thì dòng ra ngẫu nhiên từ 10% tới 100% giá trị cao nhất, số thấp ra nhiều hơn số cao.\n" +
			"Ví dụ: ghi 2 thì khoảng 50 dòng mới có 1 dòng chắc chắn đạt cao nhất.", Labels: []string{"Dòng ra đúng giá trị cao nhất"},
	}, 2)
)

func newSublimeRates(key, title, what string) *rewardbook.Book {
	labels := make([]string, SublimeMaxLevel)
	for i := range labels {
		labels[i] = fmt.Sprintf("Lên cấp %d", i+1)
	}
	return rewardbook.NewRates(rewardbook.Table{
		Key: key, Title: title, Shown: true, Labels: labels,
		Note: "Theo bản gốc.\n" +
			"Khả năng thành công của một lần Thăng Hoa " + what + ", tính bằng %. Dòng là cấp Thăng Hoa muốn lên.\n" +
			"Thất bại thì giữ nguyên cấp, và lần sau của món đó được cộng thêm 1 cho tới khi thành công.\n" +
			"Ví dụ: lên cấp 6 ghi 55, đã thất bại 4 lần thì lần sau là 59%.",
	}, 100, 90, 80, 70, 60, 55, 50, 45, 40, 35, 90, 80, 70, 60, 55, 50, 45, 40, 35, 30, 80, 70, 60, 55, 50, 45, 40, 35, 30, 30,
		70, 60, 55, 50, 45, 40, 35, 30, 30, 30, 60, 55, 50, 45, 40, 35, 30, 30, 30, 30)
}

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
