// Open-sourced by BaoLT

// Collected mystery treasures. Every treasure in the book gives the property of its own
// row to the character for good. The panel shows the same sums per kind and in total.
package statfeature

import (
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"
)

type mysteryTemplates interface {
	MysGetMystre(id int) *models.MystreTemplate
}

func MysteryBookSums(templates mysteryTemplates, books ...map[string]interface{}) map[int]int {
	sums := map[int]int{}
	for _, book := range books {
		for _, raw := range book {
			id, ok := intValue(raw)
			if !ok {
				continue
			}
			if row := templates.MysGetMystre(id); row != nil {
				sums[int(row.PropType)] += int(row.PropNum)
			}
		}
	}
	return sums
}

func (s *Service) applyMysteryBonus(bonuses *domainchar.EquipmentStatBonuses, state map[string]interface{}) {
	if bonuses == nil || s.gameDataManager == nil || len(state) == 0 {
		return
	}
	for _, raw := range stateValueAsMap(state, "mysBook") {
		if book, ok := raw.(map[string]interface{}); ok {
			for prop, value := range MysteryBookSums(s.gameDataManager, book) {
				applyCharacterPropBonus(bonuses, prop, float64(value))
			}
		}
	}
}
