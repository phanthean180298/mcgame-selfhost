// "Da Kháng Tính" of the pets: each round it takes one bad state away, first one that hurts every round, else one that takes the
// control away, never a lowered stat. Reference folder of Phan, approved on 30 December 2026. Three skills with the same text
// (SKILL542501, 542701, 543001) are not named there and still take any state.
package combat

var skinOrder = []map[StatusEffectType]bool{
	{StatusPoison: true, StatusBleed: true, StatusFire: true, StatusBurnMana: true},
	{
		StatusDizzy: true, StatusConfusion: true, StatusSleep: true, StatusIce: true, StatusLight: true,
		StatusSilence: true, StatusRebellion: true, StatusStone: true, StatusTaunt: true,
	},
}

func (tp *TurnProcessor) cleanseSkin(p *Participant, count int) []int {
	for _, group := range skinOrder {
		if tp.suffers(p, group) {
			return tp.cleanse(p, count, group)
		}
	}
	return nil
}

func (tp *TurnProcessor) suffers(p *Participant, group map[StatusEffectType]bool) bool {
	for _, timed := range p.timedBuffs {
		if !timed.rule.Good && !timed.rule.Lasting && group[timed.status()] {
			return true
		}
	}
	for _, effect := range tp.statusManager.GetEffects(p.ID) {
		if group[effect.Type] {
			return true
		}
	}
	return false
}
