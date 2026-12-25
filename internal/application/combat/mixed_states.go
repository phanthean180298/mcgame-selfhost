// Skills whose buff column is -2: the text names several states and the skill leaves one of them.
// The odds and the turns are the skill's own columns. The states of Bách Biến Trùng Kích stand
// next to the other buffs of that pet (3271 to 3273); its chase form adds silence and stone.
// Which state comes how often is written nowhere, so each is as likely as the others.
package combat

import (
	"regexp"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata/models"
)

const (
	weakBuff    = 3271
	poisonBuff  = 3272
	dizzyBuff   = 3273
	silenceBuff = 296
	stoneBuff   = 299
)

var (
	repeatWords = regexp.MustCompile(`(\d+)% cơ hội thi triển kỹ năng lần nữa`)

	changingStates = []int{dizzyBuff, poisonBuff, weakBuff}
	chasingStates  = []int{dizzyBuff, silenceBuff, poisonBuff, stoneBuff}

	mixedStates = map[string][]int{
		chaseCodes[0]: changingStates, chaseCodes[1]: changingStates, chaseCodes[2]: changingStates,
		"SKILL1000704": changingStates, "SKILL1000705": changingStates, "SKILL1000706": changingStates,
		"SKILL701903": chasingStates,
	}
)

func (a *GamedataSkillAdapter) mixedState(skill *models.SkillTemplate) *combat.BuffRule {
	mixed := &combat.BuffRule{ID: -int(skill.ID)}
	for _, id := range mixedStates[skill.CodeName] {
		buff := a.manager.GetBuff(id)
		if buff == nil {
			continue
		}
		if rule := buildBuffRule(buff, skill); rule != nil {
			mixed.OneOf = append(mixed.OneOf, rule)
		}
	}
	if mixed.Empty() {
		return nil
	}
	return mixed
}

func repeatOdds(text string) float64 {
	if m := repeatWords.FindStringSubmatch(tidyText(text)); m != nil {
		return number(m[1])
	}
	return 0
}
