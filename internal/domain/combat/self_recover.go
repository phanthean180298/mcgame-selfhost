// The pet skill "Tự Hồi Phục": at the start of a round it gives back the lower of HP and MP by share, both when the shares are
// equal. It gives 25 to 30% of what is left, at least Percent of the maximum, half as much again when it is critical. The numbers
// are from the reference folder of Phan, approved on 29 December 2026; the least share for each level is in the skill text.
// The folder does not say how often it is critical: the critical rate of the pet is used.
package combat

const (
	recoverLow      = 25
	recoverHigh     = 30
	recoverCritical = 1.5
)

func (tp *TurnProcessor) selfRecover(p *Participant) []*BattleAction {
	least := p.effectPercent(EffectSelfRecover)
	if least <= 0 || !p.IsAlive || p.MaxHP <= 0 || p.MaxMP <= 0 {
		return nil
	}
	life, mana := float64(p.CurrentHP)/float64(p.MaxHP), float64(p.CurrentMP)/float64(p.MaxMP)
	share := tp.between(recoverLow, recoverHigh)
	if tp.lucky(float64(p.timedView().Critical)) {
		share, least = share*recoverCritical, least*recoverCritical
	}
	actions := []*BattleAction{}
	if life <= mana && life < 1 {
		if heal := tp.healAction(p, max(shareOf(p.CurrentHP, share), shareOf(p.MaxHP, least))); heal != nil {
			actions = append(actions, heal)
		}
	}
	if mana <= life && mana < 1 {
		action := tp.selfAction(p, effectNameMana)
		action.TargetState = p.refill(max(shareOf(p.CurrentMP, share), shareOf(p.MaxMP, least)), 0)
		actions = append(actions, action)
	}
	return actions
}
