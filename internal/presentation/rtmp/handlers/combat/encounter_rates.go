// How often monsters stop a walking player, kept as a table the page of the rates may change while the server runs.
package combat

import "mcgame-server/internal/domain/rewardbook"

var (
	encounterColumns = []rewardbook.Field{rewardbook.Percent("rate", "Tỉ lệ %")}
	encounterRates   = rewardbook.NewRates(rewardbook.Table{
		Key: "rate_encounter", Title: "Quái chặn đường", Fields: encounterColumns, Labels: []string{"Thấp nhất, và khi bản đồ không ghi tỉ lệ", "Cao nhất"},
		Note: "Số ước lượng, tính cho mỗi lần kiểm tra. Bản đồ có tỉ lệ riêng trong dữ liệu thì theo bản đồ đó, trong khoảng thấp nhất tới cao nhất.",
	}, 30, 75)
)

func lowestEncounterRate() float64 { return float64(encounterRates.Rate(0)) / 100 }

func highestEncounterRate() float64 {
	return max(lowestEncounterRate(), float64(encounterRates.Rate(1))/100)
}
