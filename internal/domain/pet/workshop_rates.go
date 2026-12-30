// Chances of the pet workshop, kept as tables the page of the rates may change while the server runs.
package pet

import "mcgame-server/internal/domain/rewardbook"

const originalRate = "Theo bản gốc."

var (
	petStarColumns = rewardbook.Percents([]string{"rate", "lucky"}, []string{"Tỉ lệ %", "Khi có buff may mắn %"})
	petStarRates   = rewardbook.New(rewardbook.Table{
		Key: "rate_pet_star", Group: rewardbook.GroupRate, Title: "Cường hóa sao pet", Note: originalRate, Shown: true, Fields: petStarColumns,
		Labels: []string{"Lên sao 1", "Lên sao 2", "Lên sao 3", "Lên sao 4", "Lên sao 5", "Lên sao 6", "Lên sao 7", "Lên sao 8", "Lên sao 9", "Lên sao 10", "Lên sao 11", "Lên sao 12"},
		Rows: rewardbook.Rows(petStarColumns, []float64{100, 100}, []float64{100, 100}, []float64{90, 100}, []float64{80, 100}, []float64{70, 100}, []float64{60, 90},
			[]float64{50, 75}, []float64{30, 50}, []float64{30, 50}, []float64{30, 50}, []float64{30, 50}, []float64{20, 35}),
	})
	fusionRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_pet_fusion", Title: "Dung hợp pet", Note: originalRate + " Pet tím cộng thêm theo quyền VIP.", Shown: true, Labels: []string{"Pet trắng", "Pet xanh lá", "Pet xanh dương", "Pet tím"},
	}, 100, 80, 50, 30)
	seniorBlueRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_pet_senior_blue", Title: "Dung hợp pet cao cấp, xanh dương", Note: originalRate, Shown: true, Labels: rewardbook.CountLabels("pet nguyên liệu", FusionMaterials, 7),
	}, 50, 53, 58, 65, 74, 85, 100)
	seniorPurpleRates = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_pet_senior_purple", Title: "Dung hợp pet cao cấp, tím", Note: originalRate, Shown: true, Labels: rewardbook.CountLabels("pet nguyên liệu", FusionMaterials, 13),
	}, 30, 33, 36, 40, 44, 49, 54, 60, 66, 73, 81, 90, 100)
	luckStoneRate = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_pet_luck_stone", Title: "Đá may mắn khi ảo hóa pet", Note: originalRate, Shown: true, Labels: []string{"Mỗi viên cộng thêm"},
	}, 20)
)

func LuckStonePercent() int { return luckStoneRate.Rate(0) }
