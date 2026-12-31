// Whom the further blows of a chained skill with a shape strike. Every blow looks at the shape round the first
// chosen place again, so those who still stand are struck again and others take the places of the fallen. When
// nobody stands in the shape any more, the chain goes on where a new cast of the skill would go.
// A chain on one target goes on with whoever stands nearest to the fallen one, of two equally near the left one, as in
// target_nearest.go. It goes only where the skill may be aimed, never on to friends (a confused fighter stops), and as in the
// original nobody is covered from it (back_row.go). A guard steps in front of the new target too.
package combat

import (
	"slices"

	"mcgame-server/internal/domain/skill"
)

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

func (tp *TurnProcessor) nextInChain(actor, fallen *Participant, sk *skill.SkillTemplate, actionType ActionType, skillID int) *Participant {
	if actor.EntityType == ParticipantTypeCreature || fallen.Side == actor.Side {
		return nil
	}
	resolver := NewTargetResolver(tp.battle)
	may := func(p *Participant) bool { return !p.isBound() }
	if info := tp.getSkillInfo(skillID); actionType == ActionTypeSkill && info != nil {
		if info.OnlyPartner {
			return nil
		}
		valid := resolver.GetValidTargets(actor, info.CombatTarget, true)
		may = func(p *Participant) bool { return !p.isBound() && slices.Contains(valid, p) }
	}
	others := resolver.nearestOutside(nil, fallen, may)
	if len(others) == 0 {
		return nil
	}
	if isMagicSkill(sk) {
		return others[0]
	}
	return tp.guardOf(others[0])
}

func (tp *TurnProcessor) walkOnTo(actor, target *Participant, actorNewMP int) []*BattleAction {
	towards := func(kind ActionType) *BattleAction {
		return &BattleAction{
			Round: tp.battle.CurrentRound, ActorID: actor.ID, ActorPosition: actor.Position, ActorNewMP: actorNewMP,
			TargetID: target.ID, TargetPosition: target.Position, ActionType: kind,
		}
	}
	return []*BattleAction{towards(ActionTypeTurnTo), towards(ActionTypeMoveToTarget)}
}
