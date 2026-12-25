// Gives a list of things to a character. Room for all of it is checked first, so a full bag refuses the use and
// nothing is lost.
package item

import (
	"context"

	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
)

const (
	petTableType  = 12
	gearTableType = 19
	itemTableType = 29
)

type exactQualityPets interface {
	ContractPetsWithAwardQuality(ctx context.Context, charID int64, templateIDs []int, quality float64) ([]*domainpet.Pet, error)
}

func (s *Service) grantSpecs(ctx context.Context, charID int64, specs []bagRewardSpec) (*ItemEffectResult, error) {
	if err := s.ensureBagCapacityForRewards(ctx, charID, specs); err != nil {
		return nil, err
	}
	result := NewEffectResult()
	for _, spec := range specs {
		times, count := 1, spec.Count
		if spec.ItemType == domainitem.ItemTypeEquipment {
			times, count = spec.Count, 1
		}
		for range times {
			added, err := s.AddItemWithBindAndColor(ctx, charID, spec.TemplateID, spec.ItemType, count, spec.IsBound, spec.ColorCode)
			if err != nil && len(result.GrantedItems) == 0 {
				return nil, err
			}
			if err != nil {
				return result, nil
			}
			if spec.Quality > 0 {
				if added, err = s.UpdateEquipmentQuality(ctx, added.ID, spec.Quality); err != nil {
					return result, nil
				}
			}
			result.GrantedItems = append(result.GrantedItems, &GrantedItemResult{TemplateID: spec.TemplateID, Count: count, IsBound: spec.IsBound, Item: added})
		}
	}
	return result, nil
}
