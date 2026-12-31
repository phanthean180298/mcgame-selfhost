// Open-sourced by BaoLT

// Passive pet skills whose numbers stand only in the skill and buff texts of the
// original data, keyed by code name with one value per skill level. A skill that is
// missing here has a number the data does not give; docs/memory/pet-system.md lists
// those. The striking back skill is the pet's own form of it when it has learned one.
// The gems of a pet swap Phản Kích Pháp Thuật and Sáng Thế Chi Phá for gem forms with their own code names; both stay a
// strike back. The gem form of the passive has the buff rate 65 in the original data.
// Đột Kích Bí Mật strikes with skill 7035, which stands right behind it, hits three and has no text of its own.
package combat

import (
	"mcgame-server/internal/domain/combat"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
)

const (
	petPassiveLevels  = 3
	alwaysWorks       = 100
	wholeBattle       = 1 << 30
	soulShieldPercent = 7

	strikeBackFirstID = 6365
	chaseFirstID      = 6724
	hiddenStrikeID    = 7035
	hiddenStrikeCode  = "SKILL702050"
	skillFormCount    = 3
)

type petPassive struct {
	effect combat.RoundEffect
	size   [petPassiveLevels]float64
	chance [petPassiveLevels]float64
}

var (
	certain    = [petPassiveLevels]float64{alwaysWorks, alwaysWorks, alwaysWorks}
	soulShield = [petPassiveLevels]float64{soulShieldPercent, soulShieldPercent, soulShieldPercent}
	single     = [petPassiveLevels]float64{1, 1, 1}

	strikeBackCodes = [skillFormCount]string{"SKILL701790", "SKILL701791", "SKILL701792"}
	strikeBackGems  = [skillFormCount]string{"SKILL1000720", "SKILL1000721", "SKILL1000722"}
	chaseCodes      = [skillFormCount]string{"SKILL701897", "SKILL701898", "SKILL701899"}
	thunderCodes    = [skillFormCount]string{"SKILL702054", "SKILL702055", "SKILL702056"}
	beastCodes      = [skillFormCount]string{"SKILL702045", "SKILL702046", "SKILL702047"}
	treasureCodes   = [skillFormCount]string{"SKILL702016", "SKILL702017", "SKILL702018"}
)

var petPassives = map[string]petPassive{
	"SKILL490401":      {combat.EffectCleanseSkin, single, [3]float64{50, 75, 100}},
	"SKILL490701":      {combat.EffectSelfRecover, [3]float64{4, 7, 10}, certain},
	"SKILL542501":      {combat.EffectCleanse, single, [3]float64{50, 75, 100}},
	"SKILL542701":      {combat.EffectCleanse, single, [3]float64{50, 75, 100}},
	"SKILL543001":      {combat.EffectCleanse, single, [3]float64{50, 75, 100}},
	"SKILL492601":      {combat.EffectShieldHits, [3]float64{50, 75, 100}, certain},
	"SKILL702032":      {combat.EffectCleanseBody, [3]float64{1, 2, 3}, certain},
	"SKILL519001":      {combat.EffectHealReceived, [3]float64{5, 10, 15}, certain},
	"SKILL702027":      {combat.EffectCutDamage, [3]float64{5, 10, 15}, certain},
	"SKILL702049":      {combat.EffectLostHPPhysical, [3]float64{0.6, 0.8, 1}, certain},
	"SKILL702011":      {combat.EffectGuardWeakest, [3]float64{10, 15, 20}, certain},
	"SKILL536201":      {combat.EffectShieldPhysical, soulShield, [3]float64{25, 35, 50}},
	"SKILL545301":      {combat.EffectShieldPhysical, soulShield, [3]float64{30, 40, 55}},
	"SKILL545701":      {combat.EffectShieldPhysical, soulShield, [3]float64{35, 45, 60}},
	"SKILL537001":      {combat.EffectShieldMagic, soulShield, [3]float64{25, 35, 50}},
	"SKILL545601":      {combat.EffectShieldMagic, soulShield, [3]float64{30, 40, 55}},
	"SKILL546001":      {combat.EffectShieldMagic, soulShield, [3]float64{35, 45, 60}},
	"SKILL701788":      {combat.EffectStrikeBack, single, [3]float64{40, 44, 50}},
	"SKILL1000746":     {combat.EffectStrikeBack, [3]float64{0, 0, 1}, [3]float64{0, 0, 65}},
	"SKILL701900":      {combat.EffectChaseOnKill, [3]float64{1, 2, 3}, certain},
	hiddenStrikeCode:   {combat.EffectChaseOnKill, [3]float64{3, 3, 3}, [3]float64{40, 60, 80}},
	thirstForBloodCode: {combat.EffectLifeSteal, [3]float64{0, 0, 30}, certain},
	judgementCode:      {combat.EffectStateAfterSkill, [3]float64{110, 130, 150}, certain},
	freshStartCode:     {combat.EffectFreshStart, [3]float64{80, 120, 150}, [3]float64{20, 30, 40}},
	"SKILL702020":      {combat.EffectHealOnKill, [3]float64{15, 30, 45}, certain},
}

func petPassiveBuffs(pet *domainpet.Pet, data *gamedata.Manager) []combat.RoundBuff {
	if pet == nil || data == nil {
		return nil
	}
	known := make([]*models.SkillTemplate, 0, domainpet.TotalPetSkillSlots)
	for slot := 1; slot <= domainpet.TotalPetSkillSlots; slot++ {
		if skill := data.GetSkill(pet.ShownSkill(slot)); skill != nil {
			known = append(known, skill)
		}
	}
	return passiveBuffsOf(known)
}

func passiveBuffsOf(known []*models.SkillTemplate) []combat.RoundBuff {
	var buffs []combat.RoundBuff
	for _, skill := range known {
		entry, ok := petPassives[skill.CodeName]
		level := int(skill.Level)
		if !ok || level < 1 || level > petPassiveLevels || entry.size[level-1] == 0 {
			continue
		}
		buff := combat.RoundBuff{
			Cycle: 1, Rounds: 1,
			Effect: entry.effect, Percent: entry.size[level-1], Chance: entry.chance[level-1],
		}
		switch entry.effect {
		case combat.EffectGuardWeakest:
			buff.Cycle = wholeBattle
		case combat.EffectStrikeBack:
			buff.SkillID = strikeBackFirstID + level - 1
			if own := strongerForm(known, strikeBackCodes, strikeBackGems); own != nil {
				buff.SkillID = own.GetID()
			}
		case combat.EffectStateAfterSkill:
			own, _ := formOf(known, thunderCodes)
			if own == nil {
				continue
			}
			buff.TriggerSkillID = own.GetID()
			buff.SkillID = tauntFirstSkill + level - 1
			buff.State = tauntState(entry.size[level-1])
		case combat.EffectFreshStart:
			buff.State = freshState(level, entry.size[level-1])
		case combat.EffectHealOnKill:
			own, _ := formOf(known, treasureCodes)
			if own == nil {
				continue
			}
			buff.TriggerSkillID = own.GetID()
		case combat.EffectChaseOnKill:
			if skill.CodeName == hiddenStrikeCode {
				own, _ := formOf(known, beastCodes)
				if own == nil {
					continue
				}
				buff.TriggerSkillID, buff.SkillID = own.GetID(), hiddenStrikeID
				break
			}
			own, form := formOf(known, chaseCodes)
			if own == nil || own.Level < 1 || own.Level > petPassiveLevels {
				continue
			}
			buff.TriggerSkillID = own.GetID()
			buff.SkillID = chaseSkillID(form, int(own.Level), level)
			buff.MiddleFirst = true
		}
		buffs = append(buffs, buff)
	}
	return buffs
}

func chaseSkillID(form, skillLevel, passiveLevel int) int {
	return chaseFirstID + (form*petPassiveLevels+skillLevel-1)*petPassiveLevels + passiveLevel - 1
}

func strongerForm(known []*models.SkillTemplate, codes, gems [skillFormCount]string) *models.SkillTemplate {
	own, form := formOf(known, codes)
	gem, gemForm := formOf(known, gems)
	if gem != nil && (own == nil || gemForm >= form) {
		return gem
	}
	return own
}

func formOf(known []*models.SkillTemplate, codes [skillFormCount]string) (*models.SkillTemplate, int) {
	for form := skillFormCount - 1; form >= 0; form-- {
		for _, skill := range known {
			if skill.CodeName == codes[form] {
				return skill, form
			}
		}
	}
	return nil, 0
}
