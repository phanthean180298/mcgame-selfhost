// Whom the further blows of a chained skill with a shape strike. Every blow looks at the shape round the first
// chosen place again, so those who still stand are struck again and others take the places of the fallen. When
// nobody stands in the shape any more, the chain goes on where a new cast of the skill would go.
package combat

import "slices"

func (tp *TurnProcessor) chainTargets(actor *Participant, aimedAt string, first []*Participant, info *SkillInfo) func() []*Participant {
	resolver := NewTargetResolver(tp.battle)
	among := func(p *Participant) bool { return slices.Contains(first, p) }
	center := resolver.resolveSelectedTarget(aimedAt, among, false)
	if center == nil {
		center = first[0]
	}
	side := center.Side
	foes := func(p *Participant) bool { return p != nil && p.Side == side }
	return func() []*Participant {
		if inShape := resolver.getAreaTargets(center, foes, info.AreaType, info.AreaSize, true); len(inShape) > 0 {
			return inShape
		}
		anew := resolver.ResolveTargets(actor, aimedAt, info.CombatTarget, info.AreaType, info.AreaSize)
		if len(anew) > 0 {
			center = anew[0]
		}
		return anew
	}
}
