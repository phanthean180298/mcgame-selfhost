// Open-sourced by BaoLT

// Soul gem bonuses for pets. A gem's prop_type is the client's common feature
// property number. Basic stats use the direct bonus table, the rest are written
// to the named pet property. Resist pierce (61) is stored a hundred times larger
// than its own description says.
package statfeature

import (
	domainpet "mcgame-server/internal/domain/pet"
)

const (
	soulPropResistPierce      = 61
	soulResistPierceDownscale = 100
)

var soulDirectProps = map[int]bool{
	1: true, 4: true, 5: true, 6: true, 7: true, 8: true, 9: true,
	10: true, 11: true, 13: true, 34: true,
}

var soulNamedProps = map[int]string{
	31: "finalResiCritical", 32: "finalDebuffSuccRate",
	43: "finalResiDizzy", 44: "finalResiConfusion", 45: "finalResiSleep",
	46: "finalResiPoison", 49: "finalResiLight", 50: "finalResiRage",
	52: "finalConfusion", 53: "finalDizzy", 54: "finalPoison", 55: "finalRage",
	59: "finalPraDef", 60: "finalPraMagDef", 61: "finalResiDefy",
	62: "finalEnhPhyHurt", 63: "finalEnhMagicHurt", 70: "finalResiDebuff",
}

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
	if soulDirectProps[propID] {
		bonuses.AddDirect(propID, value)
		return
	}
	bonuses.AddNamed(soulNamedProps[propID], value)
}
