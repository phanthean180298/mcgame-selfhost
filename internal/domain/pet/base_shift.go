// Open-sourced by BaoLT

// The passive "Thay Đổi Trí Năng" moves a share of the base magic attack, dodge and MP
// to physical attack, hit and HP. At 30 / 60 / 90 percent its text also adds 1 / 2 / 3
// percent attack, 3 / 6 / 9 percent hit and 300 / 600 / 900 MP. Its three levels are
// SKILL491801. "Uy Nghiêm Của Rồng" (SKILL702027) adds plain critical and speed.
package pet

import "mcgame-server/internal/domain/stats"

const (
	shiftPerLevel    = 30.0
	attackPerLevel   = 1.0
	hitPerLevel      = 3.0
	manaPerLevel     = 300
	passiveMaxLevel  = 3
	propSpeedBonus   = 11
	propCritBonus    = 13
	shiftSkillCode   = "SKILL491801"
	majestySkillCode = "SKILL702027"
)

var (
	majestyCritical = [passiveMaxLevel]float64{10, 12, 15}
	majestySpeed    = [passiveMaxLevel]float64{100, 200, 300}
)

func (b *SkillStatBonuses) AddTextPassive(codeName string, level int) {
	if b == nil || level < 1 || level > passiveMaxLevel {
		return
	}
	switch codeName {
	case shiftSkillCode:
		b.Shift = max(b.Shift, shiftPerLevel*float64(level))
	case majestySkillCode:
		b.AddDirect(propCritBonus, majestyCritical[level-1])
		b.AddDirect(propSpeedBonus, majestySpeed[level-1])
	}
}

func shiftBaseStats(base stats.Result, percent float64) stats.Result {
	if percent <= 0 {
		return base
	}
	level := percent / shiftPerLevel
	share := func(value int) int { return int(float64(value) * percent / 100) }
	raised := func(value int, by float64) int { return int(float64(value) * (100 + by) / 100) }

	magic, dodge, mana := share(base.MagicAttack), share(base.Dodge), share(base.MaxMP)
	shifted := base
	shifted.MagicAttack -= magic
	shifted.Attack = raised(base.Attack+magic, attackPerLevel*level)
	shifted.Dodge -= dodge
	shifted.Hit = raised(base.Hit+dodge, hitPerLevel*level)
	shifted.MaxMP += int(manaPerLevel*level) - mana
	shifted.MaxHP += mana
	return shifted
}
