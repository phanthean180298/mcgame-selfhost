// Open-sourced by BaoLT

// The three award buttons of the panel: one bag for the winners, one for the others, and one for the ten
// best players, better for the first three places. Each button has its own saved mark.
package tula

import (
	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/domain/activity"
	"mcgame-server/internal/domain/rewardbook"
)

const (
	winRow = iota
	lossRow
)

var (
	sideFields = []rewardbook.Field{rewardbook.Item()}
	sides      = rewardbook.New(rewardbook.Table{
		Key: "tula_side", Group: rewardbook.GroupEvent, Title: "Tu La: túi thắng và thua",
		Labels: []string{"Bên thắng", "Bên thua"}, Fields: sideFields, Rows: rewardbook.Rows(sideFields, []float64{4751}, []float64{4752}),
	})
	places = rewardbook.New(rewardbook.Table{
		Key: "tula_place", Group: rewardbook.GroupEvent, Title: "Tu La: túi theo hạng", Fields: rewardbook.PlaceFields(),
		Rows: rewardbook.Rows(rewardbook.PlaceFields(), []float64{1, 1, 4754}, []float64{2, 2, 4755}, []float64{3, 3, 4756}, []float64{4, 10, 4757}),
	})
)

type Awards struct {
	Win, Loss, Rank *teamevent.Awards
}

func rankBags(result teamevent.Result) []int {
	if result.Score <= 0 {
		return nil
	}
	return rewardbook.Places(places.Rows(), result.Rank)
}

func NewAwards(states activity.States) *Awards {
	always := func(side int) func(teamevent.Result) []int {
		return func(teamevent.Result) []int { return []int{sides.Row(side).Int("item")} }
	}
	return &Awards{
		Win:  teamevent.NewAwards(states, "tula_win", always(winRow)),
		Loss: teamevent.NewAwards(states, "tula_loss", always(lossRow)),
		Rank: teamevent.NewAwards(states, "tula_rank", rankBags),
	}
}
