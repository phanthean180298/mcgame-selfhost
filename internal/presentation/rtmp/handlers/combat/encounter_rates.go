// How often monsters stop a walking player, kept as a table the page of the rates may change while the server runs.
package combat

import "mcgame-server/internal/domain/rewardbook"

var (
	encounterColumns = []rewardbook.Field{rewardbook.Percent("rate", "Tỉ lệ %")}
	encounterRates   = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_encounter", Title: "Quái chặn đường", Fields: encounterColumns, Labels: []string{"Thấp nhất", "Cao nhất"},
		Note: "Số ước lượng, bản gốc không ghi.\n" +
			"Khả năng gặp quái ở mỗi lần kiểm tra khi đang đi trên bản đồ, tính bằng %. Sau một trận có 4 giây không gặp quái.\n" +
			"Mỗi bản đồ có tỉ lệ riêng trong dữ liệu. Tỉ lệ đó nhỏ hơn dòng thấp nhất thì dùng dòng thấp nhất, lớn hơn dòng cao nhất thì dùng dòng cao nhất. Bản đồ ghi 0 thì không có quái.\n" +
			"Sách chặn quái và sách gọi quái được tính trước bảng này.\n" +
			"Ví dụ với 30 và 75: bản đồ ghi 10% thì dùng 30%, ghi 50% thì dùng 50%, ghi 90% thì dùng 75%.",
	}, 30, 75)
)

func lowestEncounterRate() float64 { return float64(encounterRates.Rate(0)) / 100 }

func highestEncounterRate() float64 {
	return max(lowestEncounterRate(), float64(encounterRates.Rate(1))/100)
}
