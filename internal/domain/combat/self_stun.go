// The rest a caster pays for a skill such as Phóng Thích Năng Lượng: it cannot act in its next turn. With SelfStunState the
// client shows the icon of that state over the caster until the turn is lost. Nothing resists it, but whatever takes a bad
// state away, Da Kháng Tính of the caster included, also ends it and takes the icon with it.
package combat

func (tp *TurnProcessor) standStill(actor *Participant, rule *SkillRule) []*BattleAction {
	if rule.SelfStunState == 0 {
		tp.statusManager.AddEffect(actor.ID, NewStatusEffect(StatusDizzy, rule.SelfStun, 0, actor.ID))
		return nil
	}
	action := tp.selfAction(actor, "")
	action.Effects = nil
	addState(action, tp.holdBuff(actor, actor, &BuffRule{ID: rule.SelfStunState, Icon: true, Status: StatusDizzy, Rounds: rule.SelfStun}))
	return []*BattleAction{action}
}
