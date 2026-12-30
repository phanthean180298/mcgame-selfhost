// Open-sourced by BaoLT

// Trial floors ("Vùng Đất Rèn Luyện"). Rewards are the tables of the client's TrialsPassMainPanel and
// TrialsPassAwardPanel. Monsters are the creatures named for each floor in the game data; the data has
// neither their formation nor their level, so both are set here.
package trials

import "mcgame-server/internal/domain/rewardbook"

const FloorCount = 5

type Reward struct {
	ItemID int
	Count  int
}

type Floor struct {
	Level     int
	Boss      []int
	Creatures []int
}

var floors = [FloorCount]Floor{
	{130, []int{1814}, []int{1794, 1795, 1796, 1797}},
	{140, []int{1846}, []int{1837, 1843, 1847, 1840}},
	{150, []int{1803, 1802}, []int{1829, 1829}},
	{160, []int{1821, 1822}, []int{1830, 1830}},
	{170, []int{1833}, []int{1834, 1835, 1831, 1831}},
}

var rewardFields = []rewardbook.Field{rewardbook.Number("floor", "Ải", 1, FloorCount), rewardbook.Item(), rewardbook.Count()}

var firstRewards = rewardbook.New(rewardbook.Table{
	Key: "trials_first", Group: rewardbook.GroupGoal, Title: "Vùng Đất Rèn Luyện: qua ải lần đầu", Shown: true,
	Note:   "Bảng quà trong game vẫn hiện quà cũ cho tới lần đóng gói client kế tiếp.",
	Fields: rewardFields,
	Rows: rewardbook.Rows(rewardFields,
		[]float64{1, 4725, 1}, []float64{1, 4591, 1}, []float64{1, 4674, 4}, []float64{1, 4735, 1},
		[]float64{2, 4726, 1}, []float64{2, 4591, 2}, []float64{2, 4674, 5}, []float64{2, 4736, 1},
		[]float64{3, 4727, 1}, []float64{3, 4592, 1}, []float64{3, 4674, 8}, []float64{3, 4737, 1},
		[]float64{4, 4728, 1}, []float64{4, 4592, 1}, []float64{4, 4674, 9}, []float64{4, 4738, 1},
		[]float64{5, 4729, 1}, []float64{5, 4592, 2}, []float64{5, 4674, 10}, []float64{5, 4739, 1},
	),
})

var weeklyRewards = rewardbook.New(rewardbook.Table{
	Key: "trials_weekly", Group: rewardbook.GroupGoal, Title: "Vùng Đất Rèn Luyện: quà tuần", Shown: true,
	Note:   "Bảng quà trong game vẫn hiện quà cũ cho tới lần đóng gói client kế tiếp.",
	Fields: rewardFields,
	Rows: rewardbook.Rows(rewardFields,
		[]float64{1, 4730, 1}, []float64{1, 4724, 3}, []float64{1, 4674, 1}, []float64{1, 4673, 1}, []float64{1, 4740, 1},
		[]float64{2, 4731, 1}, []float64{2, 4591, 1}, []float64{2, 4674, 2}, []float64{2, 4741, 1},
		[]float64{3, 4732, 1}, []float64{3, 4591, 1}, []float64{3, 4724, 2}, []float64{3, 4674, 4}, []float64{3, 4742, 1},
		[]float64{4, 4733, 1}, []float64{4, 4591, 1}, []float64{4, 4724, 4}, []float64{4, 4674, 5}, []float64{4, 4743, 1},
		[]float64{5, 4734, 1}, []float64{5, 4591, 2}, []float64{5, 4724, 2}, []float64{5, 4674, 6}, []float64{5, 4744, 1},
	),
})

func rewardsAt(book *rewardbook.Book, floor int) []Reward {
	found := []Reward{}
	for _, row := range book.Where("floor", floor) {
		found = append(found, Reward{ItemID: row.Int("item"), Count: row.Int("count")})
	}
	return found
}

func FloorAt(number int) (Floor, bool) {
	if number < 1 || number > FloorCount {
		return Floor{}, false
	}
	return floors[number-1], true
}
