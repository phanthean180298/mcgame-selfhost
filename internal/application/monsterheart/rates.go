// Chances of fusing monster hearts, kept as a table the page of the rates may change while the server runs.
package monsterheart

import (
	"strconv"

	"mcgame-server/internal/domain/rewardbook"
)

var (
	fuseColumns = rewardbook.Percents([]string{"2", "3", "4", "5"}, []string{"2 viên %", "3 viên %", "4 viên %", "5 viên %"})
	fuseRates   = rewardbook.New(rewardbook.Table{
		Key: "rate_heart", Group: rewardbook.GroupRate, Title: "Ghép Ma Tâm", Note: "Số ước lượng, bản gốc không ghi.\n" +
			"Khả năng ghép thành công, tính bằng %. Dòng là màu của Ma Tâm đem ghép, cột là số viên bỏ vào. Thành công thì được 1 viên màu kế tiếp.\n" +
			"Thất bại thì mất số viên đã bỏ, trừ khi dùng pha lê bảo vệ.\n" +
			"Ví dụ: màu 3, bỏ 4 viên ghi 45 thì được 45%.", Shown: true,
		Labels: []string{"Màu 1", "Màu 2", "Màu 3", "Màu 4", "Màu 5"}, Fields: fuseColumns,
		Rows: rewardbook.Rows(fuseColumns, []float64{25, 50, 75, 100}, []float64{20, 40, 60, 80}, []float64{15, 30, 45, 60}, []float64{10, 20, 30, 40}, []float64{1, 5, 10, 20}),
	})
)

func fuseRate(color, count int) int { return fuseRates.Row(color - 1).Int(strconv.Itoa(count)) }
