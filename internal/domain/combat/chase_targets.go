// Whom a chase after a kill strikes. Vô Song Loạn Vũ of Đại Thánh Chí Tôn always takes the one in the middle of the back row
// (place 0, on the other side 10) first while it stands, then others at random (the owner, 31 December 2026). A troop has its
// boss on that place, see boss_place.go; between players it is the first player of the team. The text of the original names
// random targets only. Every other chase stays random.
package combat

import "slices"

func (tp *TurnProcessor) chaseTargets(actor *Participant, count int, middleFirst bool) []*Participant {
	enemies := tp.randomEnemies(actor, len(tp.battle.Participants))
	if middleFirst {
		middle := slices.IndexFunc(enemies, func(p *Participant) bool {
			place := BattlePosition(p.Position)
			return place == PosEnemyCharCenter || place == PosPlayerCharCenter
		})
		if middle > 0 {
			enemies[0], enemies[middle] = enemies[middle], enemies[0]
		}
	}
	return enemies[:min(count, len(enemies))]
}
