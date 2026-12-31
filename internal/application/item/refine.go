// Rules of the equipment panel for the next equipment level and for a new quality, as its help texts give them.
// Next level: material level 4 makes purple and costs a star, 5 makes the best purple, 6 makes orange.
// New quality: only levels 5 and 6, and here level 5 costs the star. Orange stays orange, the best orange stays the best.
// Holes, gems, signature, sublimation and Kỳ Linh stay on the item; the lines, element and soul are rolled anew.
// The odds of the five prefixes are estimates. A rolled soul keeps the range of its kind from the official page of the original
// (https://mc.lezi.com/info.php?id=1743), whatever the template says; the owner approved it on 31 December 2026.
package item

import (
	"context"
	"fmt"
	"math/rand"
	"strconv"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

type RefineKind int

var soulRanges = map[int][2]int{
	character.ActivePropAttack:      {8, 14},
	character.ActivePropMagicAttack: {8, 14},
	character.ActivePropCritical:    {3, 6},
	character.ActivePropDefy:        {3, 6},
	character.ActivePropReduceHurt1: {8, 14},
	character.ActivePropReduceHurt2: {8, 14},
	character.ActivePropReduceAll:   {5, 8},
	character.ActivePropHP:          {10, 16},
}

const (
	RefineNextLevel RefineKind = iota
	RefineNewQuality
)

const (
	RefineLowestColor     = 4
	refineTopMaterial     = 6
	refineTopMaterialFrom = 61
	purpleBase            = 10
	bestPurple            = 15
	bestOrange            = item.BestQuality
	starStoneFull         = 5
	starResetFrom         = 8
	StarMax               = 10
	StarLuckBuffID        = 3263
)

func StarRate(star, stones int, lucky bool) int {
	if star < 0 || star >= StarMax || stones < 1 {
		return 0
	}
	column := "rate"
	if lucky {
		column = "lucky"
	}
	return min(100, starRates.Row(star).Int(column)*stones/starStoneFull)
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
	weights, total := prefixRates.Row(0), 0
	for _, key := range prefixKeys {
		total += weights.Int(key)
	}
	roll := intn(total)
	for index, key := range prefixKeys {
		weight := weights.Int(key)
		if roll < weight {
			return index + 1
		}
		roll -= weight
	}
	return item.QualitiesPerColor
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

func RollSoulNum(soulType int) int {
	limits, known := soulRanges[soulType]
	if !known {
		return 0
	}
	return limits[0] + rand.Intn(limits[1]-limits[0]+1)
}

func rollSoul(properties map[string]interface{}) {
	soulType := RollSoulType()
	properties["activeProp"], properties["activePropNum"] = soulType, RollSoulNum(soulType)
}

func RollSoulType() int {
	return rand.Intn(len(soulRanges)) + 1
}

func HasSoul(it *item.Item, tpl *models.EquiptTemplateTemplate) bool {
	if tpl != nil && tpl.ActivePropType > 0 {
		return true
	}
	return it != nil && toIntValue(it.Properties["activeProp"]) > 0
}

func (s *Service) RollEquipmentBind(templateID, quality int) (int, int) {
	tpl := s.GetEquipmentTemplate(templateID)
	if tpl == nil || quality < item.BindFromQuality {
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
	s.rollLines(rolled, tpl, quality)
	rolled.ColorCode = item.EquipmentColorCodeFromQuality(quality)
	rolled.StarLevel = max(0, source.StarLevel-starLoss)
	p["q"], p["quality"], p["preNameType"] = quality, quality, item.EquipmentPrefixTypeFromQuality(quality)
	p["color"] = strconv.Itoa(item.EquipmentDisplayColorFromColorCode(rolled.ColorCode))
	p["upgradeNum"] = rolled.StarLevel
	p["element"] = s.randomEquipmentElementID()
	if HasSoul(source, tpl) {
		rollSoul(p)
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
