// Numbers of divine pet skills that the original data leaves blank, found on old web pages of
// the game (2009 to 2013) and keyed by code name with one value per skill level. The sources
// and the doubts are in docs/memory/divine-pet-proposed-stats.md. A form or level without a
// source is not listed and stays as it was. The state of "Duy Trì Tín Ngưỡng" grows with the
// square of the caster's quality factor. The three "immune" states of the corridor bosses and
// Rada say "Miễn sát thương" and "Vô địch" without a number: read as all of the damage.
// The size of the hidden blow (7035) stands in the text of Đột Kích Bí Mật.
// The sizes of "Suy Yếu Linh Hồn" and "Duy Trì Tốc Độ" also grow with the square of the quality factor. They and the rules of
// the locked soul (no healing, no rising, never taken away, not on bosses) come from the reference folder of Phan, approved on
// 29 December 2026. Row 80042 is the same lock laid by a boss.
// The bomb of the high bosses (skill 3916) and Đơn Thể Chàng Kích of Nắp Ấm Tinh and Dung Nham Cầu (3625) pay 30% of the HP
// the monster has now for each blow, the use_hp of their rows, and hit with just as much before the defence of the target; other
// monsters pay nothing. The first blow was seen on the server of reference; the rest is the word of Phan of 30 December 2026.
// U Minh Huyền Vũ of Huyền Minh Linh Vũ takes its share of HP from the HP limit of the pet itself, added to the blow before the
// defence, by the word of Phan of 31 December 2026; its text names no owner of the HP. Phóng Thích Năng Lượng of Momo does the same,
// and then stands still for one turn under the icon of the state Định Thân (row 1).
package combat

import (
	"strings"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/stats"
	"mcgame-server/internal/gamedata/models"
)

const (
	energyBlastCode      = "SKILL501901"
	energyBlastBlueCode  = "SKILL526901"
	energyBlastViolet    = "SKILL527001"
	demonStrikeCode      = "SKILL463301"
	sweetWordsCode       = "SKILL463701"
	angryThunderCode     = "SKILL540101"
	cupidLightCode       = "SKILL463601"
	shelterOneCode       = "SKILL475101"
	shelterAllCode       = "SKILL475201"
	shelterAllBlueCode   = "SKILL527501"
	shelterAllVioletCode = "SKILL527601"
	keepFaithCode        = "SKILL502001"
	weakenSoulCode       = "SKILL502101"
	keepSpeedCode        = "SKILL502201"
	hiddenBlowCode       = "SKILL702051"
	thirstForBloodCode   = "SKILL503201"
	darkTortoiseCode     = "SKILL702040"
	darkTortoiseBlueCode = "SKILL702041"
	darkTortoiseViolet   = "SKILL702042"
	energyReleaseCode    = "SKILL300441"

	raisedShelterDefence = 3000

	bomberCost   = 30
	stateStill   = 1
	woundedWords = "mất hp càng nhiều"
)

type levelSizes [petPassiveLevels]float64

var (
	sourcedHits = map[string]levelSizes{
		energyBlastCode:     {40, 60, 80},
		energyBlastBlueCode: {50, 70, 90},
		energyBlastViolet:   {50, 70, 90},
		demonStrikeCode:     {121, 143, 176},
		hiddenBlowCode:      {150},
	}
	sourcedFixedHits = map[string]levelSizes{
		sweetWordsCode:   {99, 520, 999},
		angryThunderCode: {1200, 2400, 4500},
	}
	sourcedHeals = map[string]levelSizes{
		cupidLightCode: {66, 77, 99},
	}
	sourcedRegen = map[string]levelSizes{
		shelterOneCode:       {25, 45, 65},
		shelterAllCode:       {25, 25, 25},
		shelterAllBlueCode:   {25, 25, 25},
		shelterAllVioletCode: {25, 25, 25},
	}

	immuneStates = map[int][]combat.RoundEffect{
		70019: {combat.EffectImmunePhysical, combat.EffectImmuneMagic},
		70040: {combat.EffectImmunePhysical},
		70041: {combat.EffectImmuneMagic},
	}

	bomberSkills = map[int]bool{3916: true, 3625: true}

	ownLifeBlows = map[string]bool{darkTortoiseCode: true, darkTortoiseBlueCode: true, darkTortoiseViolet: true, energyReleaseCode: true}

	soulLocks = map[int]bool{2150: true, 80042: true}

	soulPower  = levelSizes{2.5, 4.5, 7.5}
	faithSpeed = levelSizes{100, 150, 200}
	faithCrit  = levelSizes{1, 1.5, 2}
	faithCut   = levelSizes{1.5, 2, 2.5}
)

func sourcedSize(table map[string]levelSizes, skill *models.SkillTemplate) float64 {
	sizes, level := table[skill.CodeName], int(skill.Level)
	if level < 1 || level > petPassiveLevels {
		return 0
	}
	return sizes[level-1]
}

func addSourcedRule(rule *combat.SkillRule, skill *models.SkillTemplate) {
	if size := sourcedSize(sourcedHits, skill); size > 0 {
		rule.MinRate, rule.MaxRate = size/percentBase, size/percentBase
	}
	if size := sourcedSize(sourcedFixedHits, skill); size > 0 {
		rule.MinRate, rule.MaxRate, rule.Flat = 0, 0, int(size)
	}
	if size := sourcedSize(sourcedHeals, skill); size > 0 {
		rule.HealPower = size
	}
	rule.HealWounds = rule.HealPower > 0 && strings.Contains(tidyText(skill.Description), woundedWords)
	if bomberSkills[int(skill.ID)] {
		rule.CostHP, rule.LifeBlow = bomberCost, bomberCost
	}
	if ownLifeBlows[skill.CodeName] {
		rule.OwnLifeBlow, rule.TargetMaxHP, rule.TargetMaxHPLow = rule.TargetMaxHP, 0, 0
	}
	if skill.CodeName == energyReleaseCode {
		rule.SelfStunState = stateStill
	}
}

func addSourcedState(rule *combat.BuffRule, skill *models.SkillTemplate) {
	if size := sourcedSize(sourcedRegen, skill); size > 0 {
		rule.Good = true
		rule.Add(combat.EffectRegenPower, size)
	}
	if effects := immuneStates[int(skill.BuffID)]; len(effects) > 0 {
		rule.Good = true
		for _, effect := range effects {
			rule.Add(effect, percentBase)
		}
	}
	if soulLocks[int(skill.BuffID)] {
		rule.Lasting, rule.NoRising = true, true
	}
	level := int(skill.Level)
	if level < 1 || level > petPassiveLevels {
		return
	}
	switch skill.CodeName {
	case shelterAllBlueCode, shelterAllVioletCode:
		rule.Props = append(rule.Props, combat.BuffProp{Prop: stats.PropPhysDef, Size: raisedShelterDefence, Flat: true})
	case weakenSoulCode:
		rule.Good, rule.ByQuality = false, true
		rule.Props = []combat.BuffProp{
			{Prop: stats.PropPhysDmgCut, Size: -soulPower[level-1]},
			{Prop: stats.PropMagDmgCut, Size: -soulPower[level-1]},
		}
	case keepSpeedCode:
		rule.Good, rule.ByQuality = true, true
		rule.Props = []combat.BuffProp{{Prop: stats.PropDodge, Size: soulPower[level-1]}}
	case keepFaithCode:
		rule.Good, rule.ByQuality = true, true
		rule.Props = []combat.BuffProp{
			{Prop: stats.PropSpeed, Size: faithSpeed[level-1], Flat: true},
			{Prop: stats.PropCritRate, Size: faithCrit[level-1]},
			{Prop: stats.PropPhysDmgCut, Size: faithCut[level-1]},
			{Prop: stats.PropMagDmgCut, Size: faithCut[level-1]},
		}
	}
}
