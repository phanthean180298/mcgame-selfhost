// Quality of equipment, as TipEquip.as shows it for shops, gift bags, quests, recipes and treasures.
// Every line of the template is rolled between the multipliers of the quality below and of the quality itself.
// From quality 5 the item gets a random element, from 6 (blue) stats for its owner once locked, from 15 (best purple) a soul.
// Equipment has 0 to 4 holes, except pet equipment, artifacts and mounts, which have none.
// The quality of a crafting material gives its colour, and the colour its level: quality 1 is level 2, 16 to 20 level 5.
// The original gives no odds for the holes, the element and the soul: they are drawn evenly here.
package item

import (
	"context"
	"math/rand"
	"strconv"

	"mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"
	"mcgame-server/internal/gamedata/models"
)

const (
	flyerKind       = 10
	mostRolledHoles = 4

	firstMaterialType = 600
	lastMaterialType  = 605
)

func hasOwnColor(tpl *models.EquiptTemplateTemplate) bool {
	return tpl != nil && tpl.Color >= 0
}

func (s *Service) AddEquipmentOfColor(ctx context.Context, charID int64, templateID, color int, isBound bool) (*item.Item, error) {
	added, err := s.AddItemWithBindAndColor(ctx, charID, templateID, item.ItemTypeEquipment, 1, isBound, item.EquipmentColorCodeFromDisplayColor(color))
	if err != nil || color <= 0 {
		return added, err
	}
	return s.UpdateEquipmentQuality(ctx, added.ID, color*item.QualitiesPerColor-rand.Intn(item.QualitiesPerColor))
}

func (s *Service) MaterialColor(templateID, quality int) int {
	tpl := s.GetItemTemplate(templateID)
	if tpl == nil || tpl.Color >= 0 || int(tpl.Type) < firstMaterialType || int(tpl.Type) > lastMaterialType {
		return 0
	}
	return item.ColorFromQuality(quality)
}

func (s *Service) EquipmentName(it *item.Item) string {
	if it == nil {
		return ""
	}
	tpl := s.GetEquipmentTemplate(it.TemplateID)
	if tpl == nil {
		return ""
	}
	return item.EquipmentName(tpl.Name, int(tpl.Color), int(tpl.Kind), it.Properties["preNameType"])
}

func (s *Service) UpdateEquipmentQuality(ctx context.Context, itemID int64, quality int) (*item.Item, error) {
	return s.ApplyEquipmentAwardAttributes(ctx, itemID, quality, 0)
}

func (s *Service) ApplyEquipmentAwardAttributes(ctx context.Context, itemID int64, quality int, prefix int) (*item.Item, error) {
	it, err := s.itemRepo.FindByID(ctx, itemID)
	if err != nil {
		return nil, err
	}
	if it.ItemType != item.ItemTypeEquipment {
		return it, nil
	}
	tpl := s.GetEquipmentTemplate(it.TemplateID)
	if domainmw.IsMWTemplate(tpl) {
		return s.rankWeapon(ctx, it, tpl, quality)
	}
	if it.Properties == nil {
		it.Properties = make(map[string]interface{})
	}
	if quality > 0 {
		s.setQuality(it, tpl, min(quality, item.BestQuality))
	}
	if prefix > 0 {
		it.Properties["preNameType"] = item.NormalizeEquipmentPrefixType(prefix)
	}
	if tpl != nil && !item.EquipmentTakesPrefix(int(tpl.Color), int(tpl.Kind)) {
		it.Properties["preNameType"] = 0
	}
	if err := s.itemRepo.Update(ctx, it); err != nil {
		return nil, err
	}
	return it, nil
}

func (s *Service) setQuality(it *item.Item, tpl *models.EquiptTemplateTemplate, quality int) {
	it.ColorCode = s.resolveItemColorCode(it.TemplateID, it.ItemType, item.EquipmentColorCodeFromQuality(quality))
	p := it.Properties
	p["q"], p["quality"], p["preNameType"] = quality, quality, item.EquipmentPrefixTypeFromQuality(quality)
	p["color"] = strconv.Itoa(item.EquipmentDisplayColorFromColorCode(it.ColorCode))
	if tpl == nil {
		return
	}
	s.rollLines(it, tpl, quality)
	if int(tpl.Kind) == flyerKind {
		return
	}
	if quality >= item.ElementFromQuality {
		p["element"] = s.randomEquipmentElementID()
	}
	if quality >= item.SoulFromQuality {
		p["activeProp"], p["activePropNum"] = RollSoulType(), RollSoulNum(tpl)
	}
	if int(tpl.Kind) != petEquipKind {
		ApplyCraftedHoles(p, rand.Intn(mostRolledHoles+1))
	}
}

func (s *Service) rollLines(it *item.Item, tpl *models.EquiptTemplateTemplate, quality int) {
	low, high := item.EquipmentQualityMultiplierRange(quality)
	p := it.Properties
	s.rollStats(p, tpl, low, high)
	p["bindMainPropNum1"], p["bindMainPropNum2"] = 0, 0
	if limit := int(tpl.BindPropNum * high); quality >= item.BindFromQuality && limit > 0 {
		p["bindMainPropNum1"], p["bindMainPropNum2"] = s.randomIntInclusive(0, limit), s.randomIntInclusive(0, limit)
	}
}

func (s *Service) rollStats(p map[string]interface{}, tpl *models.EquiptTemplateTemplate, low, high float64) {
	p["mainProp1"], p["mainPropNum1"] = int(tpl.MainProp1), s.scaledEquipmentPropRoll(int(tpl.MainPropNum1), low, high)
	p["mainProp2"], p["mainPropNum2"] = int(tpl.MainProp2), s.scaledEquipmentPropRoll(int(tpl.MainPropNum2), low, high)
	p["prop1"], p["propNum1"] = int(tpl.Prop1), s.scaledEquipmentPropRoll(int(tpl.PropNum1), low, high)
	p["prop2"], p["propNum2"] = int(tpl.Prop2), s.scaledEquipmentPropRoll(int(tpl.PropNum2), low, high)
}
