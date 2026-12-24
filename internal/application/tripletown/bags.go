// Open-sourced by BaoLT

// The first five teams get their bag, and a team with twenty points or more the bag for taking part.
package tripletown

import (
	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/domain/activity"
)

const (
	stateKey  = "triple_town"
	joinScore = 20
	joinBag   = 5113
)

var placeBags = []int{5108, 5109, 5110, 5111, 5112}

func Bags(result teamevent.Result) []int {
	switch {
	case result.Score > 0 && result.Rank >= 1 && result.Rank <= len(placeBags):
		return placeBags[result.Rank-1 : result.Rank]
	case result.Score >= joinScore:
		return []int{joinBag}
	default:
		return nil
	}
}

func NewAwards(states activity.States) *teamevent.Awards {
	return teamevent.NewAwards(states, stateKey, Bags)
}
