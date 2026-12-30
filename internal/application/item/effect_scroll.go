// Open-sourced by BaoLT

// Scrolls: experience books and encounter books start a long buff, expansion books open one more page of the bank or the bag
// or one more pet place, up to the limits in their original text. Return charms and recipe scrolls are
// handled before this, and the books of Mật Đạo are carried out by their event. Any other scroll has no effect yet, so it is refused and stays in the bag.
package item

import (
	"context"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	bankPageBook     = 324
	bagPageBook      = 325
	petPlaceBook     = 326
	petPlacesByBooks = 720
)

type scrollEffectHandler struct {
	service *Service
}

func (h *scrollEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	return int(tpl.Type) == 500
}

func (h *scrollEffectHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	templateID := int(tpl.ID)
	if event := (&eventItemEffectHandler{service: h.service}); event.CanHandle(tpl) {
		return event.Apply(ctx, uctx, char, it, tpl)
	}
	if _, ok := treasureMaps[templateID]; ok {
		return h.service.useTreasureMap(ctx, char, it, tpl)
	}
	if rule, ok := expBooks[templateID]; ok {
		return h.service.startLongBuff(ctx, char.ID, "exp_book", rule)
	}
	if rule, ok := encounterBooks[templateID]; ok {
		return h.service.startLongBuff(ctx, char.ID, "encounter_book", rule)
	}
	return expandPlaces(char, templateID)
}

func expandPlaces(char *character.Character, templateID int) (*ItemEffectResult, error) {
	char.NormalizeSlotFields()
	var key string
	var places int
	switch templateID {
	case bankPageBook:
		if char.BankSlotNum >= character.MaxBankTabs {
			return nil, pkgerrors.ErrCannotStack
		}
		char.SetBankSlotNum(char.BankSlotNum + 1)
		key, places = "bankSlotNum", char.BankSlotNum
	case bagPageBook:
		if char.BagSlotNum >= character.MaxBagTabs {
			return nil, pkgerrors.ErrCannotStack
		}
		char.SetBagSlotNum(char.BagSlotNum + 1)
		key, places = "bagSlotNum", char.BagSlotNum
	case petPlaceBook:
		if char.PetMaxNum >= petPlacesByBooks {
			return nil, pkgerrors.ErrCannotStack
		}
		char.PetMaxNum++
		char.PetSlots = char.PetMaxNum
		key, places = "petMaxNum", char.PetMaxNum
	default:
		return nil, pkgerrors.ErrCannotUseItem
	}
	result := NewEffectResult()
	result.ClientPushes = []ClientPush{{Method: "onUPP", Payload: map[string]interface{}{key: places}}}
	return result, nil
}
