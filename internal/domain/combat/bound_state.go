// The state of "Họa Địa Vi Lao". The skill first takes every state from its target, good and bad, even when the lock itself
// misses; only the locked soul (Lasting), a guard and the fairy skills stay. The one who is bound does nothing, takes no damage
// and cannot be the chosen target of a blow or of a skill, healing apart; as one of several targets it is healed and loses MP as
// always. Nothing takes the lock away, except that a guard who is bound still guards, and a blow that stuns the guard puts its
// own state in the place of the lock. Reference folder of Phan (Hoa_Dia_Vi_Lao), approved on 30 December 2026.
// Our own reading: "half the effect on a boss" halves the chance, and a guard lasts no longer than without the lock. The folder also
// says that the guard loses HP by the blow that ends the lock: not done, that blow still does no damage.
// A creature that aims at somebody who is bound loses its turn, as the folder describes; a pet looks for another foe.
package combat

import "slices"

func (p *Participant) isBound() bool {
	return slices.ContainsFunc(p.timedBuffs, func(b timedBuff) bool { return b.rule.Status == StatusBound })
}

func (p *Participant) isGuarding() bool {
	return slices.ContainsFunc(p.timedBuffs, func(b timedBuff) bool { return b.ward != "" })
}

func (tp *TurnProcessor) stripFor(target *Participant, rule *BuffRule) map[string]interface{} {
	if rule.Status != StatusBound {
		return nil
	}
	icons := target.loseBuff(func(b timedBuff) bool { return !b.rule.Lasting && b.ward == "" })
	tp.statusManager.ClearEffects(target.ID)
	target.shield = damageShield{}
	if len(icons) == 0 {
		return nil
	}
	return map[string]interface{}{stateBuffDrop: icons}
}

func (tp *TurnProcessor) releaseGuard(target *Participant, rule *BuffRule) []int {
	stops := NewStatusEffect(rule.Status, 1, 0, "")
	if rule.Status == StatusBound || stops.CanAct() || !target.isBound() || !target.isGuarding() {
		return nil
	}
	tp.statusManager.RemoveEffect(target.ID, StatusBound)
	return target.loseBuff(func(b timedBuff) bool { return b.rule.Status == StatusBound })
}

func (tp *TurnProcessor) aimsAtBound(chosenID string, targets []*Participant, info *SkillInfo) bool {
	if info.Rule != nil && info.Rule.Heals() || !picksOne(info.CombatTarget) {
		return false
	}
	anyone := func(p *Participant) bool { return p != nil }
	chosen := chooseTargetCandidate(tp.battle.GetParticipant(chosenID), participantByPositionString(tp.battle, chosenID), anyone, true)
	if chosen != nil && slices.Contains(targets, chosen) {
		return chosen.isBound()
	}
	return len(targets) == 1 && targets[0].isBound()
}

func picksOne(target TargetType) bool {
	switch target {
	case TargetEnemy, TargetEnemyPlayer, TargetEnemyCreature, TargetEnemyNoBoss, TargetTeam, TargetTeamPlayer, TargetTeamPet, TargetPlayer, TargetAnyone:
		return true
	}
	return false
}
