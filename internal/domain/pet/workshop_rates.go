// Chances of the pet workshop, kept as tables the page of the rates may change while the server runs.
package pet

import "mcgame-server/internal/domain/rewardbook"

var (
	petStarColumns = rewardbook.Percents([]string{"rate", "lucky"}, []string{"Tỉ lệ %", "Khi có buff may mắn %"})
	petStarRates   = rewardbook.New(rewardbook.Table{
		Key: "rate_pet_star", Group: rewardbook.GroupRate, Title: "Cường hóa sao pet", Note: "Theo bản gốc.\n" +
			"Khả năng thành công của một lần cường hóa pet, tính bằng %. Có buff may mắn thì dùng cột bên phải thay cho cột bên trái.\n" +
			"Thất bại thì giữ nguyên sao. Riêng pet đang từ 8 sao trở lên mà không có vật bảo vệ thì về 0 sao.\n" +
			"Ví dụ: lên sao 7 ghi 50 và 75. Bình thường được 50%, có buff được 75%.", Shown: true, Fields: petStarColumns,
		Labels: []string{"Lên sao 1", "Lên sao 2", "Lên sao 3", "Lên sao 4", "Lên sao 5", "Lên sao 6", "Lên sao 7", "Lên sao 8", "Lên sao 9", "Lên sao 10", "Lên sao 11", "Lên sao 12"},
		Rows: rewardbook.Rows(petStarColumns, []float64{100, 100}, []float64{100, 100}, []float64{90, 100}, []float64{80, 100}, []float64{70, 100}, []float64{60, 90},
			[]float64{50, 75}, []float64{30, 50}, []float64{30, 50}, []float64{30, 50}, []float64{30, 50}, []float64{20, 35}),
	})
	fusionRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_pet_fusion", Title: "Dung hợp pet", Note: "Theo bản gốc.\n" +
			"Khả năng thành công khi dung hợp pet, tính bằng %. Dòng là màu của pet chính.\n" +
			"Riêng pet tím được cộng thêm theo quyền VIP của người chơi.\n" +
			"Ví dụ: pet tím ghi 30, VIP cộng 5 thì được 35%.", Shown: true, Labels: []string{"Pet trắng", "Pet xanh lá", "Pet xanh dương", "Pet tím"},
	}, 100, 80, 50, 30)
	seniorBlueRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_pet_senior_blue", Title: "Dung hợp pet cao cấp, xanh dương", Note: "Theo bản gốc.\n" +
			"Khả năng thành công khi pet chính màu xanh dương, tính bằng %. Bỏ càng nhiều pet nguyên liệu thì càng dễ.\n" +
			"Ví dụ: dòng 6 pet nguyên liệu ghi 58 thì bỏ 6 pet được 58%.", Shown: true, Labels: rewardbook.CountLabels("pet nguyên liệu", FusionMaterials, 7),
	}, 50, 53, 58, 65, 74, 85, 100)
	seniorPurpleRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_pet_senior_purple", Title: "Dung hợp pet cao cấp, tím", Note: "Theo bản gốc.\n" +
			"Khả năng thành công khi pet chính màu tím, tính bằng %. Bỏ càng nhiều pet nguyên liệu thì càng dễ.\n" +
			"Ví dụ: dòng 10 pet nguyên liệu ghi 54 thì bỏ 10 pet được 54%.", Shown: true, Labels: rewardbook.CountLabels("pet nguyên liệu", FusionMaterials, 13),
	}, 30, 33, 36, 40, 44, 49, 54, 60, 66, 73, 81, 90, 100)
	luckStoneRate = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_pet_luck_stone", Title: "Đá may mắn khi ảo hóa pet", Note: "Theo bản gốc.\n" +
			"Mỗi viên đá may mắn cộng bao nhiêu % vào khả năng ảo hóa thành công. Tỉ lệ ban đầu do hai pet quyết định, cộng tới 100 là hết.\n" +
			"Ví dụ: hai pet cho 35%, thêm 2 viên thì được 35 + 2 × 20 = 75%.", Shown: true, Labels: []string{"Mỗi viên cộng thêm"},
	}, 20)
)

func LuckStonePercent() int { return luckStoneRate.Rate(0) }
