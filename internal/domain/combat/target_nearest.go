// Rule of Phan (30 Dec 2026) for skills with a shape: a place without anybody alive uses up no
// target. A row goes on to the next one in the row and ends with it, a column takes nobody else,
// and a cross fills its free places with whoever stands nearest to the chosen one, so
// diagonally before two places away. Of two equally near, the one on the left comes first. The
// client lights the same places in areaOf of client-web/src/game/battle.ts.
package combat

import (
	"cmp"
	"slices"
)

func (r *TargetResolver) nearestOutside(taken []*Participant, center *Participant, predicate targetPredicate) []*Participant {
	middle := battleGridCoord(center.Position)
	others := []*Participant{}
	for _, p := range r.battle.Participants {
		if p.IsAlive && p.Side == center.Side && predicate(p) && !slices.Contains(taken, p) {
			others = append(others, p)
		}
	}
	slices.SortFunc(others, func(a, b *Participant) int {
		one, two := battleGridCoord(a.Position), battleGridCoord(b.Position)
		return cmp.Or(cmp.Compare(farSquared(one, middle), farSquared(two, middle)), cmp.Compare(one.X, two.X))
	})
	return others
}

func farSquared(one, two GridCoord) int {
	across, along := one.X-two.X, one.Y-two.Y
	return across*across + along*along
}
