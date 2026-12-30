// Open-sourced by BaoLT

// Items of "Ảo Cảnh Tầm Bảo": the charms are carried out by the event, and the five prize bags hold every row
// of their plan. The plans 3-1450 to 3-1454 follow the order of the bags; the medals in the first three
// carry the names of the first three places. The bags of Quảng Trường Kỳ Thạch are in effect_gem_bags.go.
package item

import (
	"context"
	"math/rand"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

var planBags = map[int]string{4612: "3-1450", 4613: "3-1451", 4614: "3-1452", 4615: "3-1453", 4616: "3-1454"}

type CharmUser interface {
	IsCharm(itemID int) bool
	UseCharm(ctx context.Context, characterID int64, itemID int) error
}

func (s *Service) SetCharmUser(user CharmUser) { s.charmUser = user }

type eventItemEffectHandler struct {
	service *Service
}

func (h *eventItemEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	if h.service == nil || tpl == nil {
		return false
	}
	_, isPlan := planBags[int(tpl.ID)]
	if _, isGem := gemBags[int(tpl.ID)]; isPlan || isGem {
		return h.service.gameDataRec != nil
	}
	return h.service.charmUser != nil && h.service.charmUser.IsCharm(int(tpl.ID))
}

func (h *eventItemEffectHandler) Apply(ctx context.Context, _ *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	if groups, ok := gemBags[int(tpl.ID)]; ok {
		return h.service.openGemBag(ctx, char.ID, it.IsBound, groups, rand.Float64)
	}
	plan, bag := planBags[int(tpl.ID)]
	if !bag {
		if err := h.service.charmUser.UseCharm(ctx, char.ID, int(tpl.ID)); err != nil {
			return nil, err
		}
		return NewEffectResult(), nil
	}
	rows := h.service.gameDataRec.PlansOf(plan)
	if len(rows) == 0 {
		return nil, pkgerrors.ErrCannotUseItem
	}
	free, err := h.service.GetBagRemainingSlots(ctx, char.ID)
	if err != nil {
		return nil, err
	}
	if free < len(rows) {
		return nil, pkgerrors.ErrInventoryFull
	}
	result := NewEffectResult()
	for i, row := range rows {
		added, err := h.service.AddItemWithBind(ctx, char.ID, int(row.Ii), domainitem.ItemTypeConsumable, int(row.N), it.IsBound)
		if err != nil && i == 0 {
			return nil, err
		}
		if err != nil {
			break
		}
		result.GrantedItems = append(result.GrantedItems, &GrantedItemResult{TemplateID: int(row.Ii), Count: int(row.N), IsBound: it.IsBound, Item: added})
	}
	return result, nil
}
