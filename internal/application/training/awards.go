// Open-sourced by BaoLT

// Awards of the training course by level, as listed in the client panel (TXKC_AWARD_MAP and
// TXKC_ADVAN_AWARD_MAP).
package training

import (
	"fmt"

	"mcgame-server/internal/domain/rewardbook"
)

type Award struct {
	Item  int
	Count int
}

var awardFields = []rewardbook.Field{rewardbook.Item(), rewardbook.Count()}

func levelLabels() []string {
	labels := make([]string, Levels)
	for i := range labels {
		labels[i] = fmt.Sprintf("Mốc %d", i+1)
	}
	return labels
}

var freeAwards = rewardbook.New(rewardbook.Table{
	Key: "training_free", Group: rewardbook.GroupDaily, Title: "Khóa rèn luyện: hàng miễn phí", Shown: true,
	Note:   "Bảng quà trong game vẫn hiện quà cũ cho tới lần đóng gói client kế tiếp.",
	Labels: levelLabels(), Fields: awardFields,
	Rows: rewardbook.Rows(awardFields,
		[]float64{2333, 2}, []float64{5216, 1}, []float64{6733, 10}, []float64{4841, 10}, []float64{1333, 1},
		[]float64{6733, 10}, []float64{1405, 10}, []float64{2336, 1}, []float64{6733, 10}, []float64{6524, 1},
		[]float64{1365, 1}, []float64{6733, 10}, []float64{2037, 10}, []float64{6733, 35}, []float64{6524, 1},
		[]float64{5, 50}, []float64{2002, 2}, []float64{6733, 10}, []float64{2037, 5}, []float64{2336, 1},
		[]float64{6733, 10}, []float64{1315, 5}, []float64{274, 1}, []float64{2333, 1}, []float64{6733, 10},
		[]float64{2334, 2}, []float64{6733, 10}, []float64{2334, 1}, []float64{2002, 2}, []float64{6733, 35},
		[]float64{2334, 1}, []float64{5238, 1}, []float64{2334, 1}, []float64{5238, 1}, []float64{2334, 5},
		[]float64{274, 3}, []float64{2002, 2}, []float64{5216, 2}, []float64{329, 1}, []float64{6516, 1},
		[]float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1},
		[]float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1},
		[]float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1},
		[]float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1},
		[]float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1},
		[]float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1}, []float64{6526, 1},
	),
})

var paidAwards = rewardbook.New(rewardbook.Table{
	Key: "training_paid", Group: rewardbook.GroupDaily, Title: "Khóa rèn luyện: hàng nâng cao", Shown: true,
	Note:   "Bảng quà trong game vẫn hiện quà cũ cho tới lần đóng gói client kế tiếp.",
	Labels: levelLabels(), Fields: awardFields,
	Rows: rewardbook.Rows(awardFields,
		[]float64{6734, 1}, []float64{2336, 1}, []float64{6525, 3}, []float64{5215, 1}, []float64{1335, 1},
		[]float64{6524, 3}, []float64{1405, 10}, []float64{6525, 1}, []float64{1142, 1}, []float64{4595, 1},
		[]float64{5246, 1}, []float64{6525, 1}, []float64{5246, 1}, []float64{4841, 20}, []float64{2335, 1},
		[]float64{5, 99}, []float64{6524, 5}, []float64{6524, 5}, []float64{1142, 1}, []float64{4595, 1},
		[]float64{6525, 1}, []float64{2335, 1}, []float64{6524, 10}, []float64{6733, 10}, []float64{6800, 1},
		[]float64{1405, 10}, []float64{2335, 1}, []float64{3837, 1}, []float64{4841, 30}, []float64{4596, 1},
		[]float64{6733, 10}, []float64{6516, 1}, []float64{2335, 1}, []float64{6733, 10}, []float64{3837, 1},
		[]float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5}, []float64{6525, 3}, []float64{6733, 50},
		[]float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5},
		[]float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5},
		[]float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5},
		[]float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5},
		[]float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5},
		[]float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5}, []float64{6733, 5},
	),
})

func awardsOf(book *rewardbook.Book) []Award {
	awards := make([]Award, Levels)
	for i, row := range book.Rows() {
		awards[i] = Award{Item: row.Int("item"), Count: row.Int("count")}
	}
	return awards
}
