// Open-sourced by BaoLT

// Active fairy skills whose numbers stand only in their text. The amounts are those of
// the buff descriptions in data_tbl_buff, one per skill level: size is the percent of
// the effect and chance the odds of 100. A skill without a chance always works. The
// blessing against debuffs is 30 percent stronger on a Doctor, as its text says.
package statfeature

import (
	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata/models"
)

const (
	doctorClass      = 3
	doctorBlessing   = 1.3
	alwaysWorks      = 100
	fairyEffectLevel = 3
)

type fairyEffect struct {
	effect combat.RoundEffect
	size   [fairyEffectLevel]float64
	chance [fairyEffectLevel]float64
}

var certain = [fairyEffectLevel]float64{alwaysWorks, alwaysWorks, alwaysWorks}

var fairyEffects = map[string]fairyEffect{
	"skill_elf_1":  {combat.EffectHealFromAttack, [3]float64{10, 20, 30}, certain},
	"skill_elf_6":  {combat.EffectDebuffResist, [3]float64{5, 7, 12}, certain},
	"skill_elf_7":  {combat.EffectBreakDefence, [3]float64{10, 15, 20}, [3]float64{60, 70, 80}},
	"skill_elf_8":  {combat.EffectPoison, [3]float64{10, 15, 20}, [3]float64{70, 80, 90}},
	"skill_elf_9":  {combat.EffectBurnMana, [3]float64{5, 8, 13}, [3]float64{10, 20, 30}},
	"skill_elf_10": {combat.EffectDebuffHit, [3]float64{5, 7, 12}, certain},
	"skill_elf_12": {combat.EffectLostHPAttack, [3]float64{2, 3, 5}, certain},
	"skill_elf_13": {combat.EffectReflect, [3]float64{5, 8, 13}, certain},
	"skill_elf_14": {combat.EffectCutDamage, [3]float64{5, 8, 13}, certain},
	"skill_elf_15": {combat.EffectSilence, certain, [3]float64{3, 5, 7}},
	"skill_elf_16": {combat.EffectLifeSteal, [3]float64{10, 20, 30}, certain},
	"skill_elf_17": {combat.EffectSilence, certain, [3]float64{10, 20, 30}},
}

var fairyShown = map[string]int{
	"skill_elf_7":  combat.ShownBreakDefence,
	"skill_elf_8":  combat.ShownPoison,
	"skill_elf_9":  combat.ShownBurnMana,
	"skill_elf_15": combat.ShownSilence,
	"skill_elf_17": combat.ShownSeal,
}

func fairyEffectBuff(skill *models.SkillTemplate, slot, classID int) (combat.RoundBuff, bool) {
	entry, ok := fairyEffects[skill.CodeName]
	level := int(skill.Level)
	if !ok || level < 1 || level > fairyEffectLevel {
		return combat.RoundBuff{}, false
	}
	size := entry.size[level-1]
	if entry.effect == combat.EffectDebuffResist && classID == doctorClass {
		size *= doctorBlessing
	}
	shown := fairyShown[skill.CodeName]
	if shown > 0 {
		shown += level - 1
	}
	return combat.RoundBuff{
		Shown: shown,
		Slot:  slot, Cycle: fairySkillSlots, Rounds: int(skill.BuffRound),
		Effect: entry.effect, Percent: size, Chance: entry.chance[level-1],
	}, true
}
