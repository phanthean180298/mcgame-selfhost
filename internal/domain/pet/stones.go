// Open-sourced by BaoLT

// What the stones in a pet's equipment give it: stat bonuses, and stronger versions
// of skills the pet already knows. Rebuilt from the equipment, never stored.
package pet

func (p *Pet) SetStoneEffects(bonuses SkillStatBonuses, skills map[int]int) {
	p.stoneBonuses = bonuses
	p.stoneSkills = skills
}

func (p *Pet) StoneBonuses() SkillStatBonuses {
	return p.stoneBonuses
}

func (p *Pet) StoneSkill(skillID int) int {
	if stronger := p.stoneSkills[skillID]; stronger > 0 {
		return stronger
	}
	return skillID
}
