// Open-sourced by BaoLT

// Bags of the event: one for the points of the team and one more for the first five teams.
package gemplaza

import (
	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/domain/activity"
	"mcgame-server/internal/domain/rewardbook"
)

const (
	stateKey = "gem_plaza"
	ChestBag = 4708
)

var (
	scoreFields = []rewardbook.Field{rewardbook.Number("score", "Từ số điểm", 1, 1_000_000), rewardbook.Item()}
	places      = rewardbook.New(rewardbook.Table{
		Key: "gem_place", Group: rewardbook.GroupEvent, Title: "Quảng Trường Bảo Thạch: túi theo hạng đội", Fields: rewardbook.PlaceFields(),
		Rows: rewardbook.Rows(rewardbook.PlaceFields(),
			[]float64{1, 1, 4697}, []float64{2, 2, 4696}, []float64{3, 3, 4695}, []float64{4, 4, 4694}, []float64{5, 5, 4693}),
	})
	scores = rewardbook.New(rewardbook.Table{
		Key: "gem_score", Group: rewardbook.GroupEvent, Title: "Quảng Trường Bảo Thạch: túi theo điểm", Note: "Đội nhận túi của mốc điểm cao nhất đã đạt.", Fields: scoreFields,
		Rows: rewardbook.Rows(scoreFields,
			[]float64{220, 4707}, []float64{170, 4706}, []float64{130, 4705}, []float64{100, 4704}, []float64{80, 4703},
			[]float64{60, 4702}, []float64{45, 4701}, []float64{30, 4700}, []float64{20, 4699}, []float64{10, 4698}),
	})
)

func Bags(result teamevent.Result) []int {
	bags := []int{}
	best := rewardbook.Row{}
	for _, step := range scores.Rows() {
		if result.Score >= step.Int("score") && step.Int("score") > best.Int("score") {
			best = step
		}
	}
	if len(best) > 0 {
		bags = append(bags, best.Int("item"))
	}
	if result.Score > 0 {
		bags = append(bags, rewardbook.Places(places.Rows(), result.Rank)...)
	}
	return bags
}

func NewAwards(states activity.States) *teamevent.Awards {
	return teamevent.NewAwards(states, stateKey, Bags)
}
