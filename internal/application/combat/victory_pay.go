// What one player alone gets for beating a set of monsters, without fighting them: the same experience and
// bound silver that EndBattle pays, for a feature that replays a fight already won.
package combat

import domcombat "mcgame-server/internal/domain/combat"

func (s *Service) VictoryPay(playerLevel int, templates []NPCTemplateData) (exp, money int64) {
	enemies := make([]*domcombat.Participant, 0, len(templates))
	for _, template := range templates {
		template = NormalizeEncounterTemplateForPlayer(template, playerLevel)
		enemy := domcombat.NewParticipant(template.Name, template.Name, domcombat.SideEnemy, true)
		enemy.Level = template.Level
		applyTemplateStats(enemy, template)
		enemy.IsAlive = false
		enemies = append(enemies, enemy)
	}
	return s.scaleExp(domcombat.CalculateExpReward(playerLevel, enemies)), s.scaleGold(domcombat.CalculateMoneyReward(enemies))
}
