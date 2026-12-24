// Shining set: when every piece of gear has 8, 9 or 10 stars the character gains attack and HP (CHARACTORPANEL_S[26]
// of the client). The lowest piece decides. It looks at the same places as the maker set.
package item

import (
	"context"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
)

const (
	starSetLowest  = 8
	starSetHighest = 10
)

func starSetType(equipment []*domainitem.Item) int {
	lowest, filled := starSetHighest, map[int]bool{}
	for _, eq := range equipment {
		if eq == nil || eq.SlotIndex < 0 || eq.SlotIndex >= makerSetRequiredSlots {
			continue
		}
		filled[eq.SlotIndex] = true
		lowest = min(lowest, eq.StarLevel)
	}
	if len(filled) < makerSetRequiredSlots || lowest < starSetLowest {
		return 0
	}
	return lowest
}

func (s *Service) CalculateStarSet(ctx context.Context, charID int64) int {
	if s == nil || s.itemRepo == nil {
		return 0
	}
	equipment, err := s.GetEquipment(ctx, charID)
	if err != nil {
		return 0
	}
	return starSetType(equipment)
}

func (s *Service) aggregateStarSetStats(ctx context.Context, charID int64, bonuses *character.EquipmentStatBonuses) {
	hpPct, attackPct := character.StarSetBonuses(s.CalculateStarSet(ctx, charID))
	bonuses.AddPercent(character.PropMaxHP, float64(hpPct))
	bonuses.AddPercent(character.PropAttack, float64(attackPct))
	bonuses.AddPercent(character.PropMagicAttack, float64(attackPct))
}
