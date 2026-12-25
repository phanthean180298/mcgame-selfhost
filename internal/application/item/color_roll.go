// New properties for equipment whose lines stay the ones of its template, such as wings and pet equipment.
// Each colour covers five qualities, and the quality sets the range every line is rolled in.
package item

import (
	"context"
	"math/rand"
	"strconv"

	"mcgame-server/internal/domain/item"
	pkgerrors "mcgame-server/pkg/errors"
)

const qualitiesPerColor = 5

func (s *Service) rollByColor(source *item.Item, templateID, color int) *item.Item {
	tpl := s.GetEquipmentTemplate(templateID)
	if source == nil || tpl == nil {
		return nil
	}
	rolled := cloneEquipment(source)
	prefix := rand.Intn(qualitiesPerColor) + 1
	quality := max(0, color-1)*qualitiesPerColor + prefix
	low, high := item.EquipmentQualityMultiplierRange(quality)
	rolled.TemplateID = templateID
	rolled.ColorCode = item.EquipmentColorCodeFromDisplayColor(color)
	p := rolled.Properties
	p["q"], p["quality"], p["preNameType"] = quality, quality, prefix
	p["color"] = strconv.Itoa(color)
	p["mainProp1"], p["mainPropNum1"] = int(tpl.MainProp1), s.scaledEquipmentPropRoll(int(tpl.MainPropNum1), low, high)
	p["mainProp2"], p["mainPropNum2"] = int(tpl.MainProp2), s.scaledEquipmentPropRoll(int(tpl.MainPropNum2), low, high)
	p["prop1"], p["propNum1"] = int(tpl.Prop1), s.scaledEquipmentPropRoll(int(tpl.PropNum1), low, high)
	p["prop2"], p["propNum2"] = int(tpl.Prop2), s.scaledEquipmentPropRoll(int(tpl.PropNum2), low, high)
	return rolled
}

func (s *Service) rollBind(templateID, quality int) (int, int) {
	tpl := s.GetEquipmentTemplate(templateID)
	if tpl == nil {
		return 0, 0
	}
	_, high := item.EquipmentQualityMultiplierRange(quality)
	limit := int(tpl.BindPropNum * high)
	return s.randomIntInclusive(1, limit), s.randomIntInclusive(1, limit)
}

func cloneEquipment(source *item.Item) *item.Item {
	cloned := *source
	cloned.Properties = make(map[string]interface{}, len(source.Properties)+16)
	for key, value := range source.Properties {
		cloned.Properties[key] = value
	}
	return &cloned
}

func (s *Service) saveEquipment(ctx context.Context, charID int64, changed *item.Item) (*item.Item, error) {
	it, err := s.GetItemByID(ctx, charID, changed.ID)
	if err != nil {
		return nil, err
	}
	if !it.IsEquipment() {
		return nil, pkgerrors.ErrInvalidInput
	}
	it.TemplateID, it.ColorCode = changed.TemplateID, changed.ColorCode
	it.StarLevel, it.IsBound = changed.StarLevel, changed.IsBound
	it.Durability, it.MaxDurability = changed.Durability, changed.MaxDurability
	it.Properties = changed.Properties
	if it.IsBound {
		it.Properties["binded"] = "1"
	}
	if err := s.itemRepo.Update(ctx, it); err != nil {
		return nil, err
	}
	return it, nil
}
