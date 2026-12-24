// Which kind of monster heart goes to which hole: every filling of the seven holes is tried and the one that wakes the
// most combinations of a box is kept.
package main

import (
	"slices"
	"strconv"
	"strings"

	"mcgame-server/internal/application/monsterheart"
)

const heartGroups = 9

func numbers(text string) []int {
	list := []int{}
	for _, part := range strings.Split(text, "|") {
		if number, err := strconv.Atoi(part); err == nil {
			list = append(list, number)
		}
	}
	return list
}

type heartGroup struct {
	holes  []int
	wanted map[string]bool
}

func kindsKey(kinds []int) string {
	sorted := slices.Clone(kinds)
	slices.Sort(sorted)
	var key strings.Builder
	for _, kind := range sorted {
		key.WriteString(strconv.Itoa(kind))
	}
	return key.String()
}

func (w *world) heartGroups(box int) []heartGroup {
	groups := []heartGroup{}
	for number := 1; number <= heartGroups; number++ {
		first := (box*10+number)*100 + 1
		sample := w.data.GetHeartCombine(first*10 + 1)
		if sample == nil {
			break
		}
		group := heartGroup{holes: numbers(sample.PidCombine), wanted: map[string]bool{}}
		for combo := first; ; combo++ {
			row := w.data.GetHeartCombine(combo*10 + 1)
			if row == nil {
				break
			}
			group.wanted[kindsKey(numbers(row.TypeCombine))] = true
		}
		groups = append(groups, group)
	}
	return groups
}

func (w *world) heartKinds(box int, available map[int]int) map[int]int {
	kinds := []int{}
	for kind, id := range available {
		if id > 0 {
			kinds = append(kinds, kind)
		}
	}
	slices.Sort(kinds)
	groups, filling, best := w.heartGroups(box), make([]int, monsterheart.HoleCount+1), map[int]int{}
	bestScore := -1
	var fill func(hole int)
	fill = func(hole int) {
		if hole > monsterheart.HoleCount {
			score := 0
			for _, group := range groups {
				picked := make([]int, 0, len(group.holes))
				for _, place := range group.holes {
					picked = append(picked, filling[place])
				}
				if group.wanted[kindsKey(picked)] {
					score++
				}
			}
			if score > bestScore {
				bestScore = score
				for place := 1; place <= monsterheart.HoleCount; place++ {
					best[place] = filling[place]
				}
			}
			return
		}
		for _, kind := range kinds {
			if row := w.data.GetHeartHole(box*10 + hole); row != nil && row.Type > 0 && int(row.Type) != kind {
				continue
			}
			filling[hole] = kind
			fill(hole + 1)
			if bestScore == len(groups) {
				return
			}
		}
	}
	fill(1)
	return best
}
