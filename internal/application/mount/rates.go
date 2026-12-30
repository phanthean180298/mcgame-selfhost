// Chances of raising the rank of the mount, kept as a table the page of the rates may change while the server runs.
package mount

import (
	"fmt"

	"mcgame-server/internal/domain/rewardbook"
)

const mountRanks = 12

var (
	rankColumns = []rewardbook.Field{rewardbook.Percent("rate", "Tỉ lệ %"), rewardbook.Number("luck", "Cộng khi thất bại %", 1, 100)}
	rankRates   = rewardbook.New(rewardbook.Table{
		Key: "rate_mount", Group: rewardbook.GroupRate, Title: "Tiến hóa tọa kỵ", Shown: true, Labels: rankLabels(), Fields: rankColumns,
		Note: "Theo bản gốc.\n" +
			"Cột trái là khả năng thành công của một lần tiến hóa tọa kỵ, tính bằng %. Cột phải là số cộng thêm cho lần sau mỗi khi thất bại.\n" +
			"Phần cộng thêm về 0 khi thành công, và cũng về 0 khi sang ngày mới.\n" +
			"Ví dụ: từ bậc 1 lên bậc 2 ghi 40 và 3. Lần đầu được 40%, thất bại 2 lần trong ngày thì lần sau là 46%.",
		Rows: rewardbook.Rows(rankColumns, []float64{50, 4}, []float64{40, 3}, []float64{30, 2}, []float64{30, 2}, []float64{50, 4}, []float64{40, 3},
			[]float64{30, 3}, []float64{30, 2}, []float64{30, 4}, []float64{20, 3}, []float64{20, 2}, []float64{20, 2}),
	})
)

func rankLabels() []string {
	labels := make([]string, mountRanks)
	for rank := range labels {
		labels[rank] = fmt.Sprintf("Từ bậc %d lên bậc %d", rank, rank+1)
	}
	return labels
}

func rankRate(rank int) (rate, luck int) {
	row := rankRates.Row(rank)
	return row.Int("rate"), max(1, row.Int("luck"))
}
