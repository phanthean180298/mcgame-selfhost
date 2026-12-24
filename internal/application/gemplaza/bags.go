// Open-sourced by BaoLT

// Bags of the event: one for the points of the team and one more for the first five teams.
package gemplaza

import (
	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/domain/activity"
)

const (
	stateKey = "gem_plaza"
	ChestBag = 4708
)

var (
	placeBags = []int{4697, 4696, 4695, 4694, 4693}
	scoreBags = []struct{ score, bag int }{
		{220, 4707}, {170, 4706}, {130, 4705}, {100, 4704}, {80, 4703},
		{60, 4702}, {45, 4701}, {30, 4700}, {20, 4699}, {10, 4698},
	}
)

func Bags(result teamevent.Result) []int {
	bags := []int{}
	for _, step := range scoreBags {
		if result.Score >= step.score {
			bags = append(bags, step.bag)
			break
		}
	}
	if result.Score > 0 && result.Rank >= 1 && result.Rank <= len(placeBags) {
		bags = append(bags, placeBags[result.Rank-1])
	}
	return bags
}

func NewAwards(states activity.States) *teamevent.Awards {
	return teamevent.NewAwards(states, stateKey, Bags)
}
