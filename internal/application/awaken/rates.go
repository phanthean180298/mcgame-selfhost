// What a failed awakening adds to the next try, kept as a table the page of the rates may change while the server runs.
package awaken

import "mcgame-server/internal/domain/rewardbook"

var pityRate = rewardbook.NewRates(rewardbook.Table{
	Key: "rate_awaken_pity", Title: "Giác Tỉnh", Note: "Số ước lượng, bản gốc không ghi.\n" +
		"Mỗi lần Giác Tỉnh thất bại, lần sau được cộng thêm số này, tính bằng %. Thành công thì phần cộng về 0. Tỉ lệ gốc của từng cấp nằm trong dữ liệu game.\n" +
		"Ví dụ: cấp có tỉ lệ gốc 20%, ghi 1, đã thất bại 5 lần thì lần sau là 25%.", Labels: []string{"Cộng thêm sau mỗi lần thất bại"},
}, 1)

func AwakenPityStepPercent() int { return pityRate.Rate(0) }
