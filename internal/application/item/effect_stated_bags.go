// Opens a bag whose original text names everything inside. Room for all of it is checked first, so a full
// bag refuses the use and nothing is lost. What comes out is locked when the bag is.
package item

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

type statedThing struct {
	item  int
	gear  int
	count int
	color int
}

func (t statedThing) spec(bound bool) bagRewardSpec {
	spec := bagRewardSpec{TemplateID: t.item, ItemType: domainitem.ItemTypeConsumable, Count: t.count, IsBound: bound, ColorCode: t.color}
	if t.gear > 0 {
		spec.TemplateID, spec.ItemType = t.gear, domainitem.ItemTypeEquipment
	}
	return spec
}

type statedBagEffectHandler struct {
	service *Service
}

func (h *statedBagEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	return tpl != nil && len(statedThingsIn(int(tpl.ID))) > 0
}

func (h *statedBagEffectHandler) Apply(ctx context.Context, _ *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	things := statedThingsIn(int(tpl.ID))
	specs := make([]bagRewardSpec, 0, len(things))
	for _, thing := range things {
		specs = append(specs, thing.spec(it.IsBound))
	}
	result, err := h.service.grantSpecs(ctx, char.ID, specs)
	if err != nil {
		return nil, err
	}
	result.Message = fmt.Sprintf("Đã mở %s.", tpl.Name)
	return result, nil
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
