// Open-sourced by BaoLT

// The first five teams get their bag, and a team with twenty points or more the bag for taking part.
package tripletown

import (
	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/domain/activity"
	"mcgame-server/internal/domain/rewardbook"
)

const stateKey = "triple_town"

var (
	joinFields = []rewardbook.Field{rewardbook.Number("score", "Từ số điểm", 1, 1_000_000), rewardbook.Item()}
	places     = rewardbook.New(rewardbook.Table{
		Key: "triple_place", Group: rewardbook.GroupEvent, Title: "Tiêu Trừ (Triple Town): túi theo hạng đội", Fields: rewardbook.PlaceFields(),
		Rows: rewardbook.Rows(rewardbook.PlaceFields(),
			[]float64{1, 1, 5108}, []float64{2, 2, 5109}, []float64{3, 3, 5110}, []float64{4, 4, 5111}, []float64{5, 5, 5112}),
	})
	joining = rewardbook.New(rewardbook.Table{
		Key: "triple_join", Group: rewardbook.GroupEvent, Title: "Tiêu Trừ (Triple Town): túi tham gia", Note: "Chỉ dành cho đội không có túi theo hạng.",
		Labels: []string{"Đủ điểm"}, Fields: joinFields, Rows: rewardbook.Rows(joinFields, []float64{20, 5113}),
	})
)

func Bags(result teamevent.Result) []int {
	if result.Score > 0 {
		if bags := rewardbook.Places(places.Rows(), result.Rank); len(bags) > 0 {
			return bags
		}
	}
	if join := joining.Row(0); result.Score >= join.Int("score") {
		return []int{join.Int("item")}
	}
	return nil
}

func NewAwards(states activity.States) *teamevent.Awards {
	return teamevent.NewAwards(states, stateKey, Bags)
}
