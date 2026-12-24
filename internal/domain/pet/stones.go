// Open-sourced by BaoLT

// What the worn equipment does to a pet beyond its flat numbers: stat bonuses of the stones, and
// the stronger forms that suits and stones give to learned skills. Rebuilt from the equipment and
// never stored: the saved skill slots keep the learned skill, and the client is shown its form.
package pet

import "mcgame-server/internal/domain/stats"

func (p *Pet) SetStoneBonuses(bonuses SkillStatBonuses) {
	p.stoneBonuses = bonuses
}

func (p *Pet) StoneBonuses() SkillStatBonuses {
	return p.stoneBonuses
}

func (p *Pet) SetSkillForms(forms map[int]int) {
	p.skillForms = forms
}

func (p *Pet) SkillForm(skillID int) int {
	if form := p.skillForms[skillID]; form > 0 {
		return form
	}
	return skillID
}

func (p *Pet) ShownSkill(slot int) int {
	return p.SkillForm(p.SkillSlotValue(slot))
}

func (p *Pet) shownSkillValue(value interface{}) interface{} {
	if skillID, ok := parsePetSkillSlotValue(value); ok && p.skillForms[skillID] > 0 {
		return p.skillForms[skillID]
	}
	return value
}

func CriticalDamageBonus(shown int) int {
	if base := int(stats.BaseCritDmgPercent); shown >= base {
		return shown - base
	}
	return max(0, shown)
}
