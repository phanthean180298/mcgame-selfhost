// Passive pet skills that leave a state behind: one puts it on the enemies that a named skill hit,
// one frees the holder of every harmful state at the start of a round and then protects it.
package combat

func (tp *TurnProcessor) stateAfterSkill(actor *Participant, skillID int, struck []*Participant) []*BattleAction {
	actions := []*BattleAction{}
	if skillID <= 0 {
		return actions
	}
	for _, buff := range actor.activeEffects {
		if buff.Effect != EffectStateAfterSkill || buff.TriggerSkillID != skillID || buff.State == nil {
			continue
		}
		for _, target := range struck {
			if target.Side != actor.Side {
				actions = append(actions, tp.stateAction(target, tp.rollBuff(actor, target, buff.State))...)
			}
		}
	}
	return actions
}

func (tp *TurnProcessor) freshStart(p *Participant, buff RoundBuff) []*BattleAction {
	if buff.State == nil || !tp.lucky(buff.Chance) {
		return nil
	}
	all := len(p.timedBuffs) + len(tp.statusManager.GetEffects(p.ID))
	actions := tp.dropAction(p, tp.cleanse(p, all, nil))
	return append(actions, tp.stateAction(p, tp.holdBuff(p, p, buff.State))...)
}

func (tp *TurnProcessor) stateAction(p *Participant, state map[string]interface{}) []*BattleAction {
	if len(state) == 0 {
		return nil
	}
	action := tp.selfAction(p, "")
	action.Effects, action.TargetState = nil, state
	return []*BattleAction{action}
}
