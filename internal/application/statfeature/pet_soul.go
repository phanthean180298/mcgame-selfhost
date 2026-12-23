// Open-sourced by BaoLT

// Soul gem bonuses for pets. A gem's prop_type is the client's common feature
// property number. Resist pierce (61) is stored a hundred times larger
// than its own description says.
package statfeature

import (
	domainpet "mcgame-server/internal/domain/pet"
)

const (
	soulPropResistPierce      = 61
	soulResistPierceDownscale = 100
)

func (s *Service) applyPetSoulBonuses(bonuses *domainpet.SkillStatBonuses, state map[string]interface{}) {
	if bonuses == nil || len(state) == 0 || s.gameDataManager == nil {
		return
	}
	slots, _ := state["data"].(map[string]interface{})
	for _, raw := range slots {
		slot, _ := raw.(map[string]interface{})
		id, ok := intValue(slot["sid"])
		if !ok {
			continue
		}
		if gem := s.gameDataManager.GetPetSoul(id); gem != nil {
			addSoulBonus(bonuses, int(gem.PropType), gem.PropVal)
		}
	}
}

func addSoulBonus(bonuses *domainpet.SkillStatBonuses, propID int, value float64) {
	if propID == soulPropResistPierce {
		value /= soulResistPierceDownscale
	}
	bonuses.AddFeatureProp(propID, value)
}
