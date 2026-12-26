// Using an item in a battle. The item works like a supporting skill on somebody of the user's own
// side: the chosen one first, then others when it reaches several. Without a choice, or with an
// enemy chosen, it works on the user, or on the user's master when it is made for players only. An
// item that raises the dead needs a fallen target, every other one a living target. It is taken
// from the bag only when there is such a target; otherwise the turn is lost and the item stays.
// A pet uses the items in the bag of its master.
package combat

import "go.uber.org/zap"

type ItemUse struct {
	Effect *SkillInfo
	Take   func() bool
}

func (p *Participant) bagOwner() int64 {
	switch p.EntityType {
	case ParticipantTypePet:
		return p.OwnerID
	case ParticipantTypeCharacter:
		return p.EntityID
	}
	return 0
}

func (tp *TurnProcessor) executeItem(actor *Participant, cmd *BattleCommand) []*BattleAction {
	refused := []*BattleAction{{
		Round:          tp.battle.CurrentRound,
		ActorID:        actor.ID,
		ActorPosition:  actor.Position,
		TargetID:       actor.ID,
		TargetPosition: actor.Position,
		ActionType:     ActionTypeItem,
		SkillID:        cmd.ItemSlot,
	}}
	if tp.itemHandler == nil {
		return refused
	}
	use := tp.itemHandler.PrepareItem(actor.bagOwner(), cmd.ItemSlot)
	if use == nil || use.Effect == nil {
		return refused
	}
	targets := tp.itemTargets(actor, cmd.TargetID, use.Effect)
	if len(targets) == 0 || !use.Take() {
		return refused
	}
	actions := tp.executeSupport(actor, targets, use.Effect)
	for _, action := range actions {
		if action.ActionType != ActionTypeSkill {
			continue
		}
		action.ActionType, action.SkillID = ActionTypeItem, cmd.ItemSlot
		if target := tp.battle.GetParticipant(action.TargetID); target != nil {
			action.TargetNewHP = target.CurrentHP
		}
	}
	tp.logger.Debug("Item used",
		zap.String("actor_id", actor.ID),
		zap.Int("item_id", cmd.ItemSlot),
		zap.String("target_id", targets[0].ID))
	return actions
}

func (tp *TurnProcessor) itemTargets(actor *Participant, targetID string, effect *SkillInfo) []*Participant {
	resolver := NewTargetResolver(tp.battle)
	if effect.Rule != nil && effect.Rule.Revive {
		return tp.fallenAllies(actor, targetID, effect.AreaSize)
	}
	allowed := resolver.teamPredicate(actor)
	if effect.CombatTarget == TargetTeamPlayer {
		allowed = resolver.teamPlayerPredicate(actor)
	}
	chosen := chooseTargetCandidate(tp.battle.GetParticipant(targetID), participantByPositionString(tp.battle, targetID), allowed, false)
	if chosen == nil {
		chosen = actor
		if !allowed(actor) {
			chosen = resolver.resolveSelfPlayer(actor)
		}
	}
	if chosen == nil || !chosen.IsAlive {
		return nil
	}
	if effect.AreaType == AreaNone {
		return []*Participant{chosen}
	}
	return resolver.getAreaTargets(chosen, allowed, effect.AreaType, effect.AreaSize, true)
}

func (tp *TurnProcessor) turnOver(target *Participant, rule *SkillRule, action *BattleAction) {
	if share := min(shareOf(target.CurrentHP, rule.LifeToMana), target.CurrentHP-leastLifeLeft); share > 0 {
		target.CurrentHP -= share
		addState(action, target.refill(share, 0))
		addState(action, map[string]interface{}{stateHurtHP: target.CurrentHP})
	}
	if share := shareOf(target.CurrentMP, rule.ManaToLife); share > 0 {
		target.CurrentMP -= share
		target.Heal(share)
		action.Damage, action.TargetNewHP = -share, target.CurrentHP
		addState(action, map[string]interface{}{stateHurtMP: target.CurrentMP})
	}
}
