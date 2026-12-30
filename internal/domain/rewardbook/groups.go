// Groups of the reward page, and the tables many events share: places of a ranking and the item each place gets.
package rewardbook

const (
	GroupDaily = "Hằng ngày"
	GroupEvent = "Sự kiện"
	GroupFloor = "Boss và phó bản"
	GroupGoal  = "Thành tựu và ải"
	GroupLuck  = "Cầu may"

	lastPlace = 1_000_000
)

func PlaceFields() []Field {
	return []Field{Number("from", "Từ hạng", 1, lastPlace), Number("to", "Đến hạng", 1, lastPlace), Item()}
}

func Places(rows []Row, rank int) []int {
	items := []int{}
	for _, row := range rows {
		if rank >= row.Int("from") && rank <= row.Int("to") {
			items = append(items, row.Int("item"))
		}
	}
	return items
}
