// What a failed awakening adds to the next try, kept as a table the page of the rates may change while the server runs.
package awaken

import (
	"fmt"

	"mcgame-server/internal/domain/rewardbook"
)

const stepsOfASense = 11

var senseNames = [AwakenEdge / stepsOfASense]string{"Thính Giác", "Vị Giác", "Khứu Giác", "Thị Giác", "Xúc Giác", "Tiên Tri", "Ngoại Cảm"}

var levelRates = rewardbook.NewRates(rewardbook.Table{
	Key: "rate_awaken", Title: "Giác Tỉnh, tỉ lệ gốc", Shown: true, Labels: senseLabels(),
	Note: "Theo bản gốc.\n" +
		"Khả năng thành công của một lần Giác Tỉnh, tính bằng %. Mỗi dòng là một nấc của một giác quan, đi lần lượt từ trên xuống.\n" +
		"Mỗi lần thất bại, lần sau được cộng thêm theo bảng Giác Tỉnh, cộng khi thất bại.\n" +
		"Ví dụ: Thính Giác nấc 6 ghi 55, đã thất bại 3 lần, mỗi lần cộng 1, thì lần sau là 58%.",
}, 100, 90, 80, 70, 60, 55, 50, 45, 40, 35, 30,
	90, 80, 70, 60, 55, 50, 45, 40, 35, 30, 30,
	80, 70, 60, 55, 50, 45, 40, 35, 30, 30, 30,
	70, 60, 55, 50, 45, 40, 35, 30, 30, 30, 30,
	60, 55, 50, 45, 40, 35, 30, 30, 30, 30, 30,
	55, 50, 45, 40, 35, 30, 30, 30, 30, 30, 30,
	50, 45, 40, 35, 30, 30, 30, 30, 30, 30, 30)

var pityRate = rewardbook.NewRates(rewardbook.Table{
	Key: "rate_awaken_pity", Title: "Giác Tỉnh, cộng khi thất bại", Note: "Số ước lượng, bản gốc không ghi.\n" +
		"Mỗi lần Giác Tỉnh thất bại, lần sau được cộng thêm số này, tính bằng %. Thành công thì phần cộng về 0. Tỉ lệ gốc của từng nấc ở bảng Giác Tỉnh, tỉ lệ gốc.\n" +
		"Ví dụ: cấp có tỉ lệ gốc 20%, ghi 1, đã thất bại 5 lần thì lần sau là 25%.", Labels: []string{"Cộng thêm sau mỗi lần thất bại"},
}, 1)

func senseLabels() []string {
	labels := make([]string, 0, AwakenEdge)
	for _, name := range senseNames {
		for step := 1; step <= stepsOfASense; step++ {
			labels = append(labels, fmt.Sprintf("%s, nấc %d", name, step))
		}
	}
	return labels
}

func awakenRate(targetLevel int) float64 { return float64(levelRates.Rate(targetLevel - 1)) }

func AwakenPityStepPercent() int { return pityRate.Rate(0) }
