// Open-sourced by BaoLT

// Fairy bonuses. Only the guarding fairy (state 1) helps. Its five attributes go to the
// character with the same formula as the "Hiệu quả" panel of the client: a share of
// 20 to 40 percent by growth color, reduced when the satiety is under 75. Its passive
// skills (type 11) raise the character by their buff row. Its active skills give the
// owner a buff in battle: list position 1 starts in rounds 1, 6, 11, position 2 in
// rounds 2, 7, 12 and so on, as the settings panel says. A skill counts once per list,
// as the client allows only one of a kind.
package statfeature

import (
	"context"
	"math"
	"strconv"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/combat"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/domain/stats"
	"mcgame-server/internal/gamedata/models"
)

const (
	fairyGuarding      = 1
	fairyFullSatiety   = 75
	fairyGrowthPerRank = 0.2
	fairyRanksPerColor = 10
	fairyPassiveType   = 11
	fairySkillSlots    = 5
)

var (
	fairyLevelExp = []float64{
		1, 50, 250, 700, 1500, 2750, 4550, 7000, 10200, 14250,
		19250, 25300, 32500, 40950, 50750, 62000, 74800, 89250, 105450, 123500,
	}
	fairyGrowExp = []float64{
		500, 1500, 3500, 7000, 12500, 20500, 31500, 46000, 64500, 87500,
		115500, 149000, 188500, 234500, 287500, 348000, 416500, 493500, 579500, 675000,
		780500, 896500, 1023500, 1162000, 1312500, 1475500, 1651500, 1841000, 2044500, 2262500,
		2495500, 2744000, 3008500, 3289500, 3587500, 3903000, 4236500, 4588500, 4959500, 5350000,
		5760500, 6191500, 6643500, 7117000, 7612500, 8130500, 8671500, 9236000, 9824500, 10437500,
	}
	fairyColorShare = []float64{20, 25, 30, 35, 40}
	fairyAttributes = map[string]int{
		"sta": domainchar.PropStamina, "ste": domainchar.PropStrength, "agi": domainchar.PropAgility,
		"inte": domainchar.PropIntelligence, "ener": domainchar.PropSpirit,
	}
)

func fairyRank(exp float64, table []float64) int {
	rank := 0
	for rank < len(table) && exp >= table[rank] {
		rank++
	}
	return rank
}

func guardingFairy(state map[string]interface{}) map[string]interface{} {
	for id := range stateValueAsMap(state, "fairy") {
		fairy := stateValueAsMap(stateValueAsMap(state, "fairy"), id)
		if value, ok := intValue(fairy["state"]); ok && value == fairyGuarding {
			return fairy
		}
	}
	return nil
}

func fairyNumber(fairy map[string]interface{}, key string) float64 {
	value, _ := floatValue(fairy[key])
	return value
}

func fairyShare(growth int, satiety float64) float64 {
	color := min(max(growth-1, 0)/fairyRanksPerColor, len(fairyColorShare)-1)
	hunger := math.Max(fairyFullSatiety-math.Round(satiety/100), 0) / fairyFullSatiety
	return fairyColorShare[color] * (1 - hunger) / 100
}

func (s *Service) fairySkills(fairy map[string]interface{}) []*models.SkillTemplate {
	learned := stateValueAsMap(fairy, "skillFlag")
	skills := make([]*models.SkillTemplate, 0, len(learned))
	for _, raw := range learned {
		id, ok := intValue(raw)
		if !ok {
			continue
		}
		if template := s.gameDataManager.GetSkill(id); template != nil {
			skills = append(skills, template)
		}
	}
	return skills
}

func (s *Service) applyFairyBonus(bonuses *domainchar.EquipmentStatBonuses, state map[string]interface{}) {
	fairy := guardingFairy(state)
	if bonuses == nil || fairy == nil {
		return
	}
	level := fairyRank(fairyNumber(fairy, "exp"), fairyLevelExp)
	growth := fairyRank(fairyNumber(fairy, "gexp"), fairyGrowExp)
	share := fairyShare(growth, fairyNumber(fairy, "doh"))
	for key, prop := range fairyAttributes {
		perLevel := fairyNumber(fairy, key+"G") + fairyGrowthPerRank*float64(growth)
		value := share * (fairyNumber(fairy, key) + float64(max(level-1, 0))*perLevel)
		bonuses.AddFlat(prop, int(math.Round(value)))
	}
	for _, skill := range s.fairySkills(fairy) {
		if int(skill.Type) == fairyPassiveType {
			applyCharacterBuffTemplate(bonuses, s.gameDataManager.GetBuff(int(skill.BuffID)))
		}
	}
}

func (s *Service) BattleRoundBuffs(ctx context.Context, charID int64) []combat.RoundBuff {
	if s == nil || s.gameDataManager == nil {
		return nil
	}
	_, states, err := s.loadCharacterState(ctx, charID)
	if err != nil {
		return nil
	}
	fairy := guardingFairy(states[domainfeature.FeatureFairy])
	if fairy == nil {
		return nil
	}
	config := stateValueAsMap(fairy, "skillConfig")
	selected, ok := intValue(config["select"])
	if !ok || selected < 0 {
		return nil
	}
	list := stateValueAsMap(config, strconv.Itoa(selected))
	learned := map[string]*models.SkillTemplate{}
	for _, skill := range s.fairySkills(fairy) {
		learned[skill.CodeName] = skill
	}
	classID := s.classOf(ctx, charID)
	buffs := make([]combat.RoundBuff, 0, fairySkillSlots)
	for slot := 0; slot < fairySkillSlots; slot++ {
		id, _ := intValue(list["c"+strconv.Itoa(slot)])
		chosen := s.gameDataManager.GetSkill(id)
		if chosen == nil || learned[chosen.CodeName] == nil {
			continue
		}
		buffs = append(buffs, s.roundBuffs(learned[chosen.CodeName], slot, classID)...)
		delete(learned, chosen.CodeName)
	}
	return buffs
}

func (s *Service) roundBuffs(skill *models.SkillTemplate, slot, classID int) []combat.RoundBuff {
	if buff, ok := fairyEffectBuff(skill, slot, classID); ok {
		return []combat.RoundBuff{buff}
	}
	buff := s.gameDataManager.GetBuff(int(skill.BuffID))
	if buff == nil || int(skill.Type) == fairyPassiveType || int(buff.PercentFlag) != 1 {
		return nil
	}
	props := [][2]float64{{buff.Prop1, buff.PropNum1}, {buff.Prop2, buff.PropNum2}, {buff.Prop3, buff.PropNum3}}
	out := make([]combat.RoundBuff, 0, len(props))
	for _, prop := range props {
		if prop[0] <= 0 || prop[1] == 0 {
			continue
		}
		out = append(out, combat.RoundBuff{
			Slot: slot, Cycle: fairySkillSlots, Rounds: int(skill.BuffRound),
			Prop: stats.PropID(int(prop[0])), Percent: prop[1],
		})
	}
	return out
}
