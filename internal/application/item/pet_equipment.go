// Pet equipment upgrades (kind 9): next template, next colour, new properties and new bound properties.
// Prices are the client's LEVELUP, MODCOLOR, MODPRE and MODBIND tables. The two exclusive positions cost more.
package item

import (
	"context"
	"math"
	"strings"

	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

const (
	petEquipKind          = 9
	petEquipExclusiveFrom = 56
	petEquipExclusiveTo   = 57
	petEquipMaxColor      = 4
	petEquipLevelItem     = 2333
	petEquipBindItem      = 2809
	petEquipPrefixItem    = 3491
	petEquipSilverFactor  = 10
	PetEquipRerollSilver  = 30000
)

type PetEquipCost struct {
	ItemID int
	Count  int
	Silver int64
	Rate   int
}

type petColorPrice struct{ itemID, count, rate int }

var (
	petLevelCounts  = map[int]int{40: 5, 60: 10, 80: 15, 100: 20, 120: 25, 140: 50, 160: 50}
	petBindCounts   = map[int]int{40: 1, 80: 2, 100: 4, 120: 8, 140: 16, 160: 24}
	petPrefixCounts = map[int]int{3: 1, 4: 4}
	petColorPrices  = [petEquipMaxColor]petColorPrice{{2334, 1, 80}, {2334, 2, 50}, {2334, 4, 30}, {2335, 8, 20}}
)

func (s *Service) PetEquipTemplate(it *item.Item) *models.EquiptTemplateTemplate {
	if it == nil || !it.IsEquipment() {
		return nil
	}
	if tpl := s.GetEquipmentTemplate(it.TemplateID); tpl != nil && int(tpl.Kind) == petEquipKind {
		return tpl
	}
	return nil
}

func petEquipShare(tpl *models.EquiptTemplateTemplate, single, shared float64) float64 {
	position := int(tpl.Position)
	if position < petEquipExclusiveFrom || position > petEquipExclusiveTo {
		return 1
	}
	if strings.HasPrefix(tpl.ReqClassID, "|") && strings.HasSuffix(tpl.ReqClassID, "|") {
		return single
	}
	return shared
}

func petEquipSilver(level float64) int64 {
	return int64(level) * int64(level) * petEquipSilverFactor
}

func (s *Service) PetEquipLevelCost(tpl *models.EquiptTemplateTemplate) (PetEquipCost, int, bool) {
	next := s.GetEquipmentTemplate(int(tpl.NextEquTid))
	count, ok := petLevelCounts[int(tpl.ReqLevel)]
	if next == nil || !ok || int(next.Kind) != petEquipKind {
		return PetEquipCost{}, 0, false
	}
	count = int(math.Round(float64(count) * petEquipShare(tpl, 2, 1.5)))
	return PetEquipCost{petEquipLevelItem, count, petEquipSilver(next.ReqLevel), 100}, int(next.ID), true
}

func PetEquipColorCost(tpl *models.EquiptTemplateTemplate, color int) (PetEquipCost, bool) {
	if color < 0 || color >= petEquipMaxColor {
		return PetEquipCost{}, false
	}
	price := petColorPrices[color]
	count := price.count * int(petEquipShare(tpl, 4, 2))
	return PetEquipCost{price.itemID, count, petEquipSilver(tpl.ReqLevel), price.rate}, true
}

func PetEquipBindCost(tpl *models.EquiptTemplateTemplate) (PetEquipCost, bool) {
	count, ok := petBindCounts[int(tpl.ReqLevel)]
	return PetEquipCost{petEquipBindItem, count * int(petEquipShare(tpl, 4, 2)), PetEquipRerollSilver, 100}, ok
}

func PetEquipPrefixCost(tpl *models.EquiptTemplateTemplate, color int) (PetEquipCost, bool) {
	count, ok := petPrefixCounts[color]
	return PetEquipCost{petEquipPrefixItem, count * int(petEquipShare(tpl, 4, 2)), PetEquipRerollSilver, 100}, ok
}

func (s *Service) RaisePetEquip(it *item.Item, nextID int) *item.Item {
	from, to := s.GetEquipmentTemplate(it.TemplateID), s.GetEquipmentTemplate(nextID)
	if from == nil || to == nil {
		return nil
	}
	raised := cloneEquipment(it)
	raised.TemplateID = nextID
	lines := []struct {
		prop, num string
		id        float64
		old, new  float64
	}{
		{"mainProp1", "mainPropNum1", to.MainProp1, from.MainPropNum1, to.MainPropNum1},
		{"mainProp2", "mainPropNum2", to.MainProp2, from.MainPropNum2, to.MainPropNum2},
		{"prop1", "propNum1", to.Prop1, from.PropNum1, to.PropNum1},
		{"prop2", "propNum2", to.Prop2, from.PropNum2, to.PropNum2},
	}
	for _, line := range lines {
		value := float64(equipPropertyInt(raised.Properties, line.num))
		if value <= 0 {
			delete(raised.Properties, line.prop)
			delete(raised.Properties, line.num)
			continue
		}
		raised.Properties[line.prop] = int(line.id)
		if line.old > 0 {
			raised.Properties[line.num] = int(math.Round(value * line.new / line.old))
		} else {
			raised.Properties[line.num] = int(line.new)
		}
	}
	return raised
}

func (s *Service) RollPetEquip(it *item.Item, color int) *item.Item {
	rolled := s.rollByColor(it, it.TemplateID, color)
	if rolled != nil {
		rolled.Properties["bindMainPropNum1"], rolled.Properties["bindMainPropNum2"] = s.RollPetEquipBind(it.TemplateID, color)
	}
	return rolled
}

func (s *Service) RollPetEquipBind(templateID, color int) (int, int) {
	return s.rollBind(templateID, color*item.QualitiesPerColor)
}

func (s *Service) SavePetEquip(ctx context.Context, charID int64, changed *item.Item) (*item.Item, error) {
	return s.saveEquipment(ctx, charID, changed)
}

func EquipmentColor(it *item.Item) int {
	return item.EquipmentDisplayColorFromColorCode(it.ColorCode)
}
