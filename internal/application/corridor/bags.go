// The bags of the corridor: one for the first win on a floor, one a day for the highest beaten floor.
package corridor

import (
	"fmt"

	"mcgame-server/internal/domain/rewardbook"
)

func bagField(key, label string) rewardbook.Field {
	field := rewardbook.Item()
	field.Key, field.Label = key, label
	return field
}

func floorLabels() []string {
	labels := make([]string, len(floors))
	for i := range labels {
		labels[i] = fmt.Sprintf("Tầng %d", i+1)
	}
	return labels
}

var (
	bagFields = []rewardbook.Field{bagField("first", "Thắng lần đầu"), bagField("daily", "Mỗi ngày")}
	floorBags = rewardbook.New(rewardbook.Table{
		Key: "corridor", Group: rewardbook.GroupFloor, Title: "Hành Lang: túi của từng tầng",
		Labels: floorLabels(), Fields: bagFields,
		Rows: rewardbook.Rows(bagFields,
			[]float64{4926, 4934},
			[]float64{4927, 4934},
			[]float64{4928, 4935},
			[]float64{4929, 4935},
			[]float64{4930, 4936},
			[]float64{4931, 4936},
			[]float64{4932, 4937},
			[]float64{4933, 4938},
			[]float64{5998, 5999},
			[]float64{6000, 6001},
			[]float64{6283, 6282},
		),
	})
)

func bagsOf(floor int) rewardbook.Row { return floorBags.Row(floor - 1) }
