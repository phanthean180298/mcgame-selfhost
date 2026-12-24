// Open-sourced by BaoLT

// The three award buttons of the panel: one bag for the winners, one for the others, and one for the ten
// best players, better for the first three places. Each button has its own saved mark.
package tula

import (
	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/domain/activity"
)

const (
	winBag   = 4751
	lossBag  = 4752
	lastRank = 10
	restBag  = 4757
)

var topBags = []int{4754, 4755, 4756}

type Awards struct {
	Win, Loss, Rank *teamevent.Awards
}

func rankBags(result teamevent.Result) []int {
	switch {
	case result.Score <= 0 || result.Rank < 1 || result.Rank > lastRank:
		return nil
	case result.Rank <= len(topBags):
		return topBags[result.Rank-1 : result.Rank]
	default:
		return []int{restBag}
	}
}

func NewAwards(states activity.States) *Awards {
	always := func(bag int) func(teamevent.Result) []int {
		return func(teamevent.Result) []int { return []int{bag} }
	}
	return &Awards{
		Win:  teamevent.NewAwards(states, "tula_win", always(winBag)),
		Loss: teamevent.NewAwards(states, "tula_loss", always(lossBag)),
		Rank: teamevent.NewAwards(states, "tula_rank", rankBags),
	}
}
