// Open-sourced by BaoLT

// Prizes. The rates for keys and charms, the experience and money per monster are the original scripts of
// the three monsters; the plans are rows of the plan table. Which plan belongs to which chest is read from
// the order and value of the four plans that follow the prize bags.
package mirage

import (
	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/domain/activity"
	"mcgame-server/internal/gamedata/models"
)

const (
	CharmPlan = "3-1446"
	charmRate = 0.5
	lastPlace = 10
	firstBag  = 4612
	placeBag  = 4615
	restBag   = 4616
)

type Reward struct {
	Exp     float64
	Money   float64
	KeyRate float64
	KeyPlan string
}

var Rewards = map[int]Reward{
	Imp:   {Exp: 1, Money: 0.5, KeyRate: 0.5, KeyPlan: "3-1447"},
	Guard: {Exp: 2, Money: 1, KeyRate: 1, KeyPlan: "3-1448"},
	Elite: {Exp: 3, Money: 1.5, KeyRate: 1, KeyPlan: "3-1449"},
}

type Lock struct {
	Key  int
	Plan string
}

var Locks = map[int]Lock{
	Gold:    {Key: 4619, Plan: "2-1455"},
	Silver:  {Key: 4618, Plan: "2-1456"},
	Bronze:  {Key: 4617, Plan: "2-1457"},
	Mystery: {Plan: "2-1458"},
}

func (r Reward) Plans(roll func() float64) []string {
	plans := []string{}
	if roll() < charmRate {
		plans = append(plans, CharmPlan)
	}
	if roll() < r.KeyRate {
		plans = append(plans, r.KeyPlan)
	}
	return plans
}

func Pick(rows []*models.PlanTemplate, roll float64) (itemID, count int) {
	total := 0.0
	for _, row := range rows {
		total += row.R
	}
	at := roll * total
	for _, row := range rows {
		if row.R <= 0 {
			continue
		}
		if at -= row.R; at < 0 {
			return int(row.Ii), int(row.N)
		}
	}
	return 0, 0
}

func bags(result teamevent.Result) []int {
	switch {
	case result.Rank < 1:
		return nil
	case result.Rank <= 3:
		return []int{firstBag + result.Rank - 1}
	case result.Rank <= lastPlace:
		return []int{placeBag}
	default:
		return []int{restBag}
	}
}

func NewAwards(states activity.States) *teamevent.Awards {
	return teamevent.NewAwards(states, "mirage", bags)
}
