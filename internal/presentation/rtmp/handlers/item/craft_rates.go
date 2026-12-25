// Chances and quality of made equipment, from the level of the materials. The four buckets are green,
// blue, purple and orange.
package item

import (
	"strconv"
	"strings"

	domainitem "mcgame-server/internal/domain/item"
	gamedatamodels "mcgame-server/internal/gamedata/models"
)

func craftPreviewRatesForMaterialLevel(level int) (craftPreviewRates, bool) {
	switch level {
	case 2:
		return craftPreviewRates{100, 0, 0, 0}, true
	case 3:
		return craftPreviewRates{0, 100, 0, 0}, true
	case 4:
		return craftPreviewRates{0, 0, 100, 0}, true
	case 5:
		return craftPreviewRates{0, 0, 95, 5}, true
	case 6:
		return craftPreviewRates{0, 0, 0, 100}, true
	default:
		return craftPreviewRates{}, false
	}
}

func craftPreviewRatesToDTO(rates craftPreviewRates) map[string]interface{} {
	return map[string]interface{}{
		"makePer1": rates[0],
		"makePer2": rates[1],
		"makePer3": rates[2],
		"makePer4": rates[3],
	}
}

func craftPreviewIndexFromResultColorCode(colorCode int) int {
	colorCode = domainitem.NormalizeEquipmentColorCode(colorCode)
	if colorCode < 2 || colorCode > 5 {
		return 0
	}

	return colorCode - 1
}

func craftResultColorCodeFromPreviewIndex(index int) int {
	if index < 1 || index > 4 {
		return 0
	}

	return index + 1
}

func selectCraftPreviewIndex(rates craftPreviewRates, roll float64) int {
	if roll < 0 {
		roll = 0
	}
	if roll >= 1 {
		roll = 0.999999999999
	}

	position := roll * 100
	for idx, rate := range rates {
		if rate <= 0 {
			continue
		}
		if position < float64(rate) {
			return idx + 1
		}
		position -= float64(rate)
	}

	for idx := len(rates) - 1; idx >= 0; idx-- {
		if rates[idx] > 0 {
			return idx + 1
		}
	}

	return 0
}

func highestCraftPreviewIndex(rates craftPreviewRates) int {
	for idx := len(rates) - 1; idx >= 0; idx-- {
		if rates[idx] > 0 {
			return idx + 1
		}
	}

	return 0
}

func craftPrefixTypeForPreviewSelection(selectedPreviewIndex int, rates craftPreviewRates, roll float64) int {
	if selectedPreviewIndex < 1 || selectedPreviewIndex > len(rates) {
		return 0
	}

	highestPreviewIndex := highestCraftPreviewIndex(rates)
	if highestPreviewIndex == 0 {
		return 0
	}

	if selectedPreviewIndex != highestPreviewIndex {
		return 5
	}

	if roll < 0 {
		roll = 0
	}
	if roll >= 1 {
		roll = 0.999999999999
	}

	return int(roll*5) + 1
}

func craftQualityFromPreviewIndexAndPrefix(previewIndex int, prefixType int) int {
	if previewIndex < 1 || previewIndex > 4 {
		return 0
	}
	if prefixType < 1 || prefixType > 5 {
		return 0
	}

	return (previewIndex-1)*domainitem.QualitiesPerColor + prefixType
}

func craftQualityFromPreviewSelection(selectedPreviewIndex int, rates craftPreviewRates, roll float64) int {
	prefixType := craftPrefixTypeForPreviewSelection(selectedPreviewIndex, rates, roll)
	if prefixType <= 0 {
		return 0
	}

	return craftQualityFromPreviewIndexAndPrefix(selectedPreviewIndex, prefixType)
}

func craftEquipmentLevel(equipTemplate *gamedatamodels.EquiptTemplateTemplate) int {
	if equipTemplate == nil {
		return 0
	}

	if level := int(equipTemplate.ReqLevel); level > 0 {
		return level
	}

	if level := int(equipTemplate.ItemLevel); level > 0 {
		return level
	}

	return 0
}

func defaultCraftPreviewTier(equipTemplate *gamedatamodels.EquiptTemplateTemplate) int {
	if equipTemplate == nil {
		return 1
	}

	tier := domainitem.NormalizeEquipmentColorCode(int(equipTemplate.ColorCode))
	if tier > 0 {
		return tier
	}

	tier = domainitem.NormalizeEquipmentColorCode(int(equipTemplate.Color))
	if tier > 0 {
		return tier
	}

	return 1
}

func craftDisplayInt(value interface{}) int {
	switch typed := value.(type) {
	case nil:
		return 0
	case int:
		return typed
	case int8:
		return int(typed)
	case int16:
		return int(typed)
	case int32:
		return int(typed)
	case int64:
		return int(typed)
	case float32:
		return int(typed)
	case float64:
		return int(typed)
	case string:
		parsed, err := strconv.Atoi(strings.TrimSpace(typed))
		if err != nil {
			return 0
		}
		return parsed
	default:
		return 0
	}
}

func craftMaterialTier(it *domainitem.Item) int {
	if it == nil {
		return 0
	}

	tier := domainitem.NormalizeEquipmentColorCode(it.ColorCode)
	if tier > 0 {
		return tier
	}

	if it.Properties == nil {
		return 0
	}

	tier = domainitem.NormalizeEquipmentColorCode(craftDisplayInt(it.Properties["color"]))
	if tier > 0 {
		return tier
	}

	quality := craftDisplayInt(it.Properties["q"])
	if quality <= 0 {
		quality = craftDisplayInt(it.Properties["quality"])
	}

	return domainitem.EquipmentColorCodeFromQuality(quality)
}

func craftMaterialLevel(gameData interface {
	GetItem(id int) *gamedatamodels.ItemTemplateTemplate
}, it *domainitem.Item) int {
	if it == nil {
		return 0
	}

	if it.Properties != nil {
		if level := craftDisplayInt(it.Properties["level"]); level > 0 {
			return level
		}
		if level := craftDisplayInt(it.Properties["itemLevel"]); level > 0 {
			return level
		}
	}

	if gameData != nil {
		template := gameData.GetItem(it.TemplateID)
		if template != nil {
			if level := int(template.Level); level > 0 {
				return level
			}

			if level := int(template.ItemLevel); level > 0 {
				return level
			}

			if level := craftMaterialLevelFromColorCode(int(template.ColorCode)); level > 0 {
				return level
			}

			if level := craftMaterialLevelFromColorCode(int(template.Color)); level > 0 {
				return level
			}
		}
	}

	if level := craftMaterialLevelFromColorCode(it.ColorCode); level > 0 {
		return level
	}

	if it.Properties != nil {
		if level := craftMaterialLevelFromColorCode(craftDisplayInt(it.Properties["color"])); level > 0 {
			return level
		}
		if level := craftMaterialLevelFromColorCode(craftDisplayInt(it.Properties["colorCode"])); level > 0 {
			return level
		}
	}

	return 0
}

func craftMaterialLevelFromColorCode(colorCode int) int {
	colorCode = domainitem.NormalizeEquipmentColorCode(colorCode)
	if colorCode <= 0 {
		return 0
	}

	return colorCode + 1
}

func resolveCustomCraftPreviewRates(gameData interface {
	GetItem(id int) *gamedatamodels.ItemTemplateTemplate
}, selections []craftMaterialSelection, equipTemplate *gamedatamodels.EquiptTemplateTemplate) (craftPreviewRates, bool, bool) {
	if len(selections) == 0 {
		return craftPreviewRates{}, false, false
	}

	equipmentLevel := craftEquipmentLevel(equipTemplate)
	lowestLevel := 0
	for _, selection := range selections {
		level := craftMaterialLevel(gameData, selection.item)
		_, ok := craftPreviewRatesForMaterialLevel(level)
		if !ok {
			return craftPreviewRates{}, false, false
		}
		if level >= 6 && equipmentLevel > 0 && equipmentLevel <= 60 {
			return craftPreviewRates{}, false, true
		}
		if lowestLevel == 0 || level < lowestLevel {
			lowestLevel = level
		}
	}

	if lowestLevel == 0 {
		return craftPreviewRates{}, false, false
	}

	rates, ok := craftPreviewRatesForMaterialLevel(lowestLevel)
	if !ok {
		return craftPreviewRates{}, false, false
	}

	return rates, true, false
}

func fallbackCraftTier(selections []craftMaterialSelection, equipTemplate *gamedatamodels.EquiptTemplateTemplate) int {
	if len(selections) == 0 {
		return defaultCraftPreviewTier(equipTemplate)
	}

	materialTier := 0
	for _, selection := range selections {
		tier := craftMaterialTier(selection.item)
		if tier <= 0 {
			return defaultCraftPreviewTier(equipTemplate)
		}
		if materialTier == 0 || tier < materialTier {
			materialTier = tier
		}
	}

	if materialTier > 0 {
		return materialTier
	}

	return defaultCraftPreviewTier(equipTemplate)
}

func fallbackCraftRates(selections []craftMaterialSelection, equipTemplate *gamedatamodels.EquiptTemplateTemplate) craftPreviewRates {
	index := max(craftPreviewIndexFromResultColorCode(fallbackCraftTier(selections, equipTemplate)), 1)
	rates := craftPreviewRates{}
	rates[index-1] = 100
	return rates
}
