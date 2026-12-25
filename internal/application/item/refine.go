// Rules of the equipment panel for the next equipment level and for a new quality, as its help texts give them.
// Next level: material level 4 makes purple and costs a star, 5 makes the best purple, 6 makes orange.
// New quality: only levels 5 and 6, and here level 5 costs the star. Orange stays orange, the best orange stays the best.
// Holes, gems, signature, sublimation and Kỳ Linh stay on the item; the lines, element and soul are rolled anew.
// The odds of the five prefixes and the highest soul value where the template has none are estimates.
package item

import (
	"context"
	"fmt"
	"math/rand"
	"strconv"

	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

type RefineKind int

const (
	RefineNextLevel RefineKind = iota
	RefineNewQuality
)

const (
	RefineLowestColor     = 4
	refineTopMaterial     = 6
	refineTopMaterialFrom = 61
	purpleBase            = 15
	bestPurple            = 20
	bestOrange            = 25
	soulTypes             = 8
	soulFallbackMax       = 10
	bindFromQuality       = 6
	starStoneFull         = 5
	starResetFrom         = 8
	StarMax               = 10
	StarLuckBuffID        = 3263
)

var refinePrefixWeights = [qualitiesPerColor]int{22, 22, 22, 22, 12}

var (
	starRates      = [StarMax + 1]int{100, 100, 100, 90, 80, 70, 60, 50, 30, 30, 30}
	starLuckyRates = [StarMax + 1]int{100, 100, 100, 100, 100, 95, 80, 70, 45, 45, 45}
)

func StarRate(star, stones int, lucky bool) int {
	if star < 0 || star >= StarMax || stones < 1 {
		return 0
	}
	rates := starRates
	if lucky {
		rates = starLuckyRates
	}
	return min(100, rates[star+1]*stones/starStoneFull)
}

func StarAfterTry(star int, won bool) int {
	if won {
		return star + 1
	}
	if star >= starResetFrom {
		return 0
	}
	return star
}

func refinePrefix(intn func(int) int) int {
	total := 0
	for _, weight := range refinePrefixWeights {
		total += weight
	}
	roll := intn(total)
	for index, weight := range refinePrefixWeights {
		if roll < weight {
			return index + 1
		}
		roll -= weight
	}
	return qualitiesPerColor
}

func RefineQuality(kind RefineKind, materialLevel, quality, equipLevel int, intn func(int) int) (result, starLoss int, ok bool) {
	orange := quality > bestPurple
	if quality <= purpleBase {
		return 0, 0, false
	}
	switch materialLevel {
	case 4:
		if kind != RefineNextLevel || orange {
			return 0, 0, false
		}
		return purpleBase + refinePrefix(intn), 1, true
	case 5:
		if kind == RefineNewQuality {
			starLoss = 1
		}
		if orange {
			return quality, starLoss, true
		}
		return bestPurple, starLoss, true
	case refineTopMaterial:
		if equipLevel < refineTopMaterialFrom {
			return 0, 0, false
		}
		if quality >= bestOrange {
			return bestOrange, 0, true
		}
		return bestPurple + refinePrefix(intn), 0, true
	}
	return 0, 0, false
}

func RollSoulNum(tpl *models.EquiptTemplateTemplate) int {
	limit := soulFallbackMax
	if tpl != nil && tpl.ActivePropNum > 0 {
		limit = int(tpl.ActivePropNum)
	}
	return rand.Intn(limit) + 1
}

func RollSoulType() int {
	return rand.Intn(soulTypes) + 1
}

func HasSoul(it *item.Item, tpl *models.EquiptTemplateTemplate) bool {
	if tpl != nil && tpl.ActivePropType > 0 {
		return true
	}
	return it != nil && toIntValue(it.Properties["activeProp"]) > 0
}

func (s *Service) RollEquipmentBind(templateID, quality int) (int, int) {
	tpl := s.GetEquipmentTemplate(templateID)
	if tpl == nil || quality < bindFromQuality {
		return 0, 0
	}
	_, high := item.EquipmentQualityMultiplierRange(quality)
	limit := int(tpl.BindPropNum * high)
	return s.randomIntInclusive(0, limit), s.randomIntInclusive(0, limit)
}

func (s *Service) RollRefined(source *item.Item, templateID, quality, starLoss int) *item.Item {
	tpl := s.GetEquipmentTemplate(templateID)
	if source == nil || tpl == nil {
		return nil
	}
	rolled := cloneEquipment(source)
	p := rolled.Properties
	s.ApplyRandomizedEquipmentPropertyRolls(rolled, tpl, quality)
	rolled.ColorCode = item.EquipmentColorCodeFromQuality(quality)
	rolled.StarLevel = max(0, source.StarLevel-starLoss)
	p["q"], p["quality"], p["preNameType"] = quality, quality, item.EquipmentPrefixTypeFromQuality(quality)
	p["color"] = strconv.Itoa(item.EquipmentDisplayColorFromColorCode(rolled.ColorCode))
	p["upgradeNum"] = rolled.StarLevel
	p["element"] = s.randomEquipmentElementID()
	if HasSoul(source, tpl) {
		p["activeProp"], p["activePropNum"] = RollSoulType(), RollSoulNum(tpl)
	}
	if templateID != source.TemplateID {
		rolled.TemplateID = templateID
		endure, left := max(0, int(tpl.EndureMax)), max(0, int(tpl.EndureMax))
		rolled.MaxDurability, rolled.Durability = &endure, &left
		p["tid"] = strconv.Itoa(templateID)
		p["endureMax"], p["endureLeft"] = fmt.Sprint(endure), fmt.Sprint(left)
	}
	return rolled
}

func (s *Service) SaveGear(ctx context.Context, charID int64, changed *item.Item) (*item.Item, error) {
	return s.saveEquipment(ctx, charID, changed)
}

func (s *Service) CanStayWorn(ctx context.Context, charID int64, changed *item.Item) error {
	if !changed.IsEquipped() {
		return nil
	}
	slot, err := s.wearSlot(ctx, charID, changed)
	if err != nil {
		return err
	}
	if int(slot) != changed.SlotIndex {
		return pkgerrors.ErrInvalidSlot
	}
	return nil
}
