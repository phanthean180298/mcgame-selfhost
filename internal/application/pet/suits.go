// Set bonuses of pet equipment, as the client's equipment tooltip counts them. Only pieces of colour 2
// (blue) or better count. Ordinary pieces (slots 1-6): bonus line n needs n+1 pieces of the same suit, and
// its strength is the best colour that many pieces reach. Exclusive pieces (slots 7-8): both of one suit
// give every line and strengthen the skill named by the suit; the lower of the two colours decides.
// Blue gives half of the written number, the next colour the full number and the best one double.
package pet

import (
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"
)

const (
	petSuitMinColor       = 2
	petSuitMaxColor       = 4
	petExclusiveSlotStart = 7
	petExclusivePieces    = 2
	suitPropPhyHurt       = 26
	suitPropCritDamage    = 27
	suitFineUnit          = 100
)

var petSuitStrength = map[int]float64{2: 0.5, 3: 1, 4: 2}

type wornPetPiece struct {
	Slot   int
	SuitID int
	Color  int
}

type petSuitKey struct {
	suitID    int
	exclusive bool
}

type suitEffect struct {
	apply func(*domainpet.SkillStatBonuses, int, float64)
	prop  int
}

var (
	suitDirect = (*domainpet.SkillStatBonuses).AddDirect
	suitScaled = (*domainpet.SkillStatBonuses).AddScaled
	suitNamed  = (*domainpet.SkillStatBonuses).AddFeatureProp
)

var petSuitEffects = map[int]suitEffect{
	1: {suitDirect, 1}, 2: {suitScaled, 1}, 3: {suitDirect, 2}, 4: {suitScaled, 2},
	5: {suitDirect, 4}, 6: {suitScaled, 4}, 7: {suitDirect, 5}, 8: {suitScaled, 5},
	9: {suitDirect, 6}, 10: {suitScaled, 6}, 11: {suitDirect, 7}, 12: {suitScaled, 7},
	13: {suitDirect, 8}, 14: {suitDirect, 9}, 15: {suitDirect, 10}, 16: {suitDirect, 11},
	17: {suitScaled, 11}, 18: {suitDirect, 12}, 19: {suitDirect, 13}, 20: {suitNamed, 14},
	21: {suitNamed, 32}, 22: {suitNamed, 31}, 23: {suitDirect, 34}, 24: {suitNamed, 58},
	25: {suitNamed, 61}, 26: {suitNamed, 62},
}

func suitColorReached(colors []int, pieces int) int {
	for color := petSuitMaxColor; color >= petSuitMinColor; color-- {
		reached := 0
		for _, worn := range colors {
			if worn >= color {
				reached++
			}
		}
		if reached >= pieces {
			return color
		}
	}
	return 0
}

func petSuitLines(suit *models.EquiptSuitTemplate) [5][2]int {
	return [5][2]int{
		{int(suit.SuitProp1), int(suit.SuitPropNum1)}, {int(suit.SuitProp2), int(suit.SuitPropNum2)},
		{int(suit.SuitProp3), int(suit.SuitPropNum3)}, {int(suit.SuitProp4), int(suit.SuitPropNum4)},
		{int(suit.SuitProp5), int(suit.SuitPropNum5)},
	}
}

func addPetSuitLine(bonuses *domainpet.SkillStatBonuses, line [2]int, color int) {
	prop, number := line[0], float64(line[1])*petSuitStrength[color]
	if prop <= 0 || number <= 0 {
		return
	}
	switch prop {
	case suitPropCritDamage:
		bonuses.AddNamed("finalCriticalDamage", number/suitFineUnit)
		return
	case suitPropPhyHurt:
		number /= suitFineUnit
	default:
		number = float64(int(number))
	}
	if effect, ok := petSuitEffects[prop]; ok {
		effect.apply(bonuses, effect.prop, number)
	}
}

func (s *Service) petSuitBonuses(pieces []wornPetPiece) (domainpet.SkillStatBonuses, map[string]int) {
	bonuses := domainpet.NewSkillStatBonuses()
	strengthened := map[string]int{}
	worn := map[petSuitKey][]int{}
	for _, piece := range pieces {
		if piece.SuitID > 0 && piece.Color >= petSuitMinColor {
			key := petSuitKey{piece.SuitID, piece.Slot >= petExclusiveSlotStart}
			worn[key] = append(worn[key], min(piece.Color, petSuitMaxColor))
		}
	}
	for key, colors := range worn {
		suit := s.gameDataManager.GetEquipSuit(key.suitID)
		if suit == nil {
			continue
		}
		for index, line := range petSuitLines(suit) {
			needed := index + 2
			if key.exclusive {
				needed = petExclusivePieces
			}
			addPetSuitLine(&bonuses, line, suitColorReached(colors, needed))
		}
		if color := suitColorReached(colors, petExclusivePieces); key.exclusive && color > 0 && suit.SiCodeName != "" {
			strengthened[suit.SiCodeName] = max(color, strengthened[suit.SiCodeName])
		}
	}
	return bonuses, strengthened
}

func wornPetPieceOf(slot int, item *domainitem.Item, template *models.EquiptTemplateTemplate) wornPetPiece {
	return wornPetPiece{Slot: slot, SuitID: int(template.SuitID), Color: domainitem.EquipmentDisplayColorFromColorCode(item.ColorCode)}
}
