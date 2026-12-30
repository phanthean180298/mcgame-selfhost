// Who may be struck by hand, as the original client decides it (BattleCreatureView.as, Battle.as). Places 0-4 and 10-14
// are the back row, and the one before place p stands at p+5. Somebody is covered while that one is alive. One who is
// covered cannot strike another who is covered, neither with a plain blow nor with a skill of type 1. Other skills,
// items and catching are free, and so are blows that a state, a counter or a chain sends elsewhere. How the original
// server chose for monsters is unknown, so monsters still pick from everybody.
package combat

import "math/rand"

func inBackRow(position int) bool {
	return position >= 0 && position/rowLength%2 == 0
}

func (b *Battle) isCovered(p *Participant) bool {
	if p == nil || !inBackRow(p.Position) {
		return false
	}
	guard := b.GetParticipantByPosition(FacingCell(p.Position))
	return guard != nil && guard.IsAlive && guard.Side == p.Side
}

func (b *Battle) CanStrike(actor, target *Participant) bool {
	return actor == nil || target == nil || actor.Side == target.Side || !b.isCovered(actor) || !b.isCovered(target)
}

func (b *Battle) AllowsOrder(command *BattleCommand, info *SkillInfo) bool {
	if !struckByHand(command, info) {
		return true
	}
	target := b.GetParticipant(command.TargetID)
	if target == nil {
		target = participantByPositionString(b, command.TargetID)
	}
	return target == nil || !target.IsAlive || b.CanStrike(b.GetParticipant(command.ActorID), target)
}

func struckByHand(command *BattleCommand, info *SkillInfo) bool {
	switch command.ActionType {
	case ClientActionAttack:
		return true
	case ClientActionSkill:
		return info != nil && info.Close
	}
	return false
}

func SelectReachableTarget(battle *Battle, actor *Participant, side Side) *Participant {
	reachable := filterParticipants(battle.GetAliveParticipants(side), func(p *Participant) bool {
		return !p.isBound() && (!inBackRow(actor.Position) || !battle.isCovered(p))
	})
	if len(reachable) == 0 {
		return nil
	}
	return reachable[rand.Intn(len(reachable))]
}
