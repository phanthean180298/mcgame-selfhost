// Passive pet skills that leave a state behind: one puts it on the enemies that a named skill hit and that still
// stand, as a deed of its own when it has a companion skill, else together with the last blow; one frees the holder of every harmful state at the start of a round and then protects it.
package combat

func (tp *TurnProcessor) stateAfterSkill(actor *Participant, skillID int, struck []*Participant, last map[string]*BattleAction) []*BattleAction {
	if skillID <= 0 || !actor.IsAlive {
		return nil
	}
	deeds := []*BattleAction{}
	for _, buff := range actor.activeEffects {
		if buff.Effect != EffectStateAfterSkill || buff.TriggerSkillID != skillID || buff.State == nil {
			continue
		}
		for _, target := range struck {
			if target.Side == actor.Side || !target.IsAlive {
				continue
			}
			shown := last[target.ID]
			if info := tp.getSkillInfo(buff.SkillID); info != nil && info.Template != nil {
				shown = tp.supportAction(actor, target, info.Template)
				deeds = append(deeds, shown)
			}
			addState(shown, tp.rollBuff(actor, target, buff.State))
		}
	}
	if len(deeds) > 0 {
		deeds = append(deeds, buildTurnBackAction(tp.battle.CurrentRound, actor))
	}
	return deeds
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
