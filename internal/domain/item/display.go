// Open-sourced by BaoLT

// Colour, prefix and stat range of equipment, as Basic.as and TipEquip.as of the original client read them.
// A quality runs from 1 to 20: five qualities for each colour from green to orange, and the place inside the five is the prefix.
// The colour code kept on an item is one above the colour the client draws, white being 1.
// Equipment whose template names a colour keeps that colour and has no prefix; artifacts and mounts have none either.
package item

import (
	"strconv"
	"strings"
)

const (
	QualitiesPerColor  = 5
	BestQuality        = 20
	ElementFromQuality = 5
	BindFromQuality    = 6
	SoulFromQuality    = 15
	kindMagicWeapon    = 8
	kindFlyer          = 10
)

var equipmentQualityPrefixes = [...]string{
	"",
	"Bình Thường ",
	"Cường Hóa ",
	"Tinh Xảo ",
	"Hoàn Mỹ ",
	"Trác Việt ",
}

var equipmentQualityMultipliers = [...]float64{
	1,
	1.05,
	1.1,
	1.15,
	1.2,
	1.25,
	1.3,
	1.35,
	1.4,
	1.45,
	1.5,
	1.6,
	1.7,
	1.8,
	1.9,
	2.1,
	2.3,
	2.5,
	2.7,
	2.9,
	3.5,
}

func NormalizeEquipmentColorCode(colorCode int) int {
	if colorCode < 0 {
		return 0
	}
	if colorCode > 5 {
		return 5
	}
	return colorCode
}

func NormalizeEquipmentPrefixType(prefixType int) int {
	if prefixType < 0 {
		return 0
	}
	if prefixType > 5 {
		return 5
	}
	return prefixType
}

func EquipmentPrefixTypeFromQuality(quality int) int {
	if quality <= 0 {
		return 0
	}

	prefixType := quality % 5
	if prefixType == 0 {
		prefixType = 5
	}

	return prefixType
}

func EquipmentColorCodeFromQuality(quality int) int {
	if quality <= 0 {
		return 0
	}

	return EquipmentColorCodeFromDisplayColor(ColorFromQuality(quality))
}

func ColorFromQuality(quality int) int {
	return max(0, quality+QualitiesPerColor-1) / QualitiesPerColor
}

func EquipmentQualityFromColorCode(colorCode, prefixType int) int {
	color := EquipmentDisplayColorFromColorCode(colorCode)
	if color <= 0 {
		return 0
	}

	return (color-1)*QualitiesPerColor + max(1, NormalizeEquipmentPrefixType(prefixType))
}

func EquipmentTakesPrefix(templateColor, kind int) bool {
	return templateColor < 0 && kind != kindMagicWeapon && kind != kindFlyer
}

func EquipmentPrefixType(value interface{}) int {
	return NormalizeEquipmentPrefixType(displayIntValue(value))
}

func EquipmentName(name string, templateColor, kind int, prefix interface{}) string {
	if name == "" || !EquipmentTakesPrefix(templateColor, kind) {
		return name
	}

	return equipmentQualityPrefixes[EquipmentPrefixType(prefix)] + name
}

func EquipmentQualityMultiplierRange(quality int) (float64, float64) {
	if quality <= 0 {
		return 1, 1
	}

	highIndex := quality
	if highIndex > len(equipmentQualityMultipliers)-1 {
		highIndex = len(equipmentQualityMultipliers) - 1
	}
	lowIndex := highIndex - 1
	if lowIndex < 0 {
		lowIndex = 0
	}

	return equipmentQualityMultipliers[lowIndex], equipmentQualityMultipliers[highIndex]
}

func EquipmentDisplayColorFromColorCode(colorCode int) int {
	colorCode = NormalizeEquipmentColorCode(colorCode)
	if colorCode <= 0 {
		return 0
	}

	return colorCode - 1
}

func EquipmentColorCodeFromDisplayColor(color int) int {
	if color < 0 {
		return 0
	}
	if color > 4 {
		color = 4
	}

	return NormalizeEquipmentColorCode(color + 1)
}

func PopupNoticeColor(itemType ItemType, colorCode int) int {
	if itemType == ItemTypeEquipment {
		return EquipmentDisplayColorFromColorCode(colorCode)
	}
	if colorCode < 0 {
		return -1
	}
	return colorCode
}

func displayIntValue(value interface{}) int {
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
