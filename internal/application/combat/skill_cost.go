// Costs of a skill that its text does not tell. In the skill table a "use_mp" or "use_hp" below 1 is a share,
// of the caster's maximum MP and, by the word of Phan of 30 December 2026, of the HP the caster has now; from 1 up it is a number of points. Where the text
// names the same cost, the text counts and nothing is added. A support skill whose effect the data gives no
// size for does nothing yet and costs no share until it does. The couple skills are those the client lists.
package combat

import (
	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata/models"
)

var coupleSkills = map[string]bool{"SKILL487901": true, "SKILL463101": true}

func hasEffect(rule *combat.SkillRule) bool {
	return !rule.Empty() || rule.SelfHeal > 0
}

func addTableCost(rule *combat.SkillRule, skill *models.SkillTemplate) {
	rule.NeedHP = max(tableShare(skill.UseHP), neededLife(skill.Description))
	if rule.CostMP == 0 {
		rule.ShareMP = tableShare(skill.UseMP)
	}
	if rule.CostHP == 0 {
		rule.ShareHP = tableShare(skill.UseHP)
	}
}

func tableShare(cost float64) float64 {
	if cost <= 0 || cost >= 1 {
		return 0
	}
	return cost * percentBase
}
