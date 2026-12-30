// What a failed awakening adds to the next try, kept as a table the page of the rates may change while the server runs.
package awaken

import "mcgame-server/internal/domain/rewardbook"

var pityRate = rewardbook.NewRates(rewardbook.Table{
	Key: "rate_awaken_pity", Title: "Giác Tỉnh", Note: "Số ước lượng. Tỉ lệ gốc của từng cấp nằm trong dữ liệu game.", Labels: []string{"Cộng thêm sau mỗi lần thất bại"},
}, 1)

func AwakenPityStepPercent() int { return pityRate.Rate(0) }
