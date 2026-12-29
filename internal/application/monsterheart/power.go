// Open-sourced by BaoLT

// What the placed hearts are worth. Each vessel has up to a few groups of holes; when every hole of a
// group is filled, the kinds of its hearts pick one combination. The combination takes the colour of its
// weakest heart and grows with the summed talent of its hearts and with the vessel level. All amounts are
// kept in the table unit until the end, so many small ones do not round to nothing. Critical damage (71) is a
// fraction of one in the client table (0.5 means +50%), so it is turned into a percentage like the damage properties.
// A combination gives at most max_num of its white row, the limit the panel shows, after colour, talent and vessel are counted.
package monsterheart

import (
	"slices"
	"strconv"
	"strings"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"
)

const (
	tableUnit   = 10000
	percentUnit = 100
	groupMax    = 9
	comboMax    = 99
)

type Catalog interface {
	GetMonsterHeart(id int) *models.CreaturehHeartTemplate
	GetHeartCombine(id int) *models.CreaturehCombineTemplate
	GetHeartVessel(id int) *models.CreaturehContainTemplate
	GetHeartHole(id int) *models.CreaturehPointTemplate
}

var percentProps = map[int]bool{59: true, 60: true, 62: true, 63: true, 71: true}

func numberList(text string) []int {
	numbers := []int{}
	for _, part := range strings.Split(text, "|") {
		if number, err := strconv.Atoi(part); err == nil {
			numbers = append(numbers, number)
		}
	}
	return numbers
}

func findCombos(catalog Catalog, holes map[int]int, box int) map[int]CombineEntry {
	found := map[int]CombineEntry{}
	for group := 1; group <= groupMax; group++ {
		first := (box*10+group)*percentUnit + 1
		sample := catalog.GetHeartCombine(first*10 + 1)
		if sample == nil {
			break
		}
		kinds, entry := []int{}, CombineEntry{}
		for _, hole := range numberList(sample.PidCombine) {
			heart := catalog.GetMonsterHeart(holes[hole])
			if heart == nil {
				kinds = nil
				break
			}
			kinds = append(kinds, int(heart.Type))
			entry.Talent += int(heart.HeartTalent)
			if color := int(heart.Color) + 1; entry.Color == 0 || color < entry.Color {
				entry.Color = color
			}
		}
		if len(kinds) == 0 {
			continue
		}
		slices.Sort(kinds)
		for combo := first; combo < first+comboMax; combo++ {
			tpl := catalog.GetHeartCombine(combo*10 + 1)
			if tpl == nil {
				break
			}
			wanted := numberList(tpl.TypeCombine)
			slices.Sort(wanted)
			if slices.Equal(wanted, kinds) {
				found[combo] = entry
				break
			}
		}
	}
	return found
}

func (s *State) refreshCombos(catalog Catalog, box int) {
	if catalog != nil {
		s.HadActCombine[box] = findCombos(catalog, s.HadActHole[box], box)
	}
}

func Bonuses(catalog Catalog, state *State) domainchar.EquipmentStatBonuses {
	totals := map[int]float64{}
	for box, holes := range state.HadActHole {
		for _, held := range holes {
			if heart := catalog.GetMonsterHeart(held); heart != nil {
				totals[int(heart.PropType)] += heart.Propnum
			}
		}
		vessel := catalog.GetHeartVessel(box*10 + state.HeartBoxLev[box])
		if vessel == nil {
			continue
		}
		for combo, entry := range state.HadActCombine[box] {
			if tpl := catalog.GetHeartCombine(combo*10 + entry.Color); tpl != nil {
				amount := tpl.PNum1 * float64(entry.Talent) / tableUnit * vessel.Num / tableUnit
				if white := catalog.GetHeartCombine(combo*10 + 1); white != nil && white.MaxNum > 0 {
					amount = min(amount, white.MaxNum)
				}
				totals[int(tpl.PropType1)] += amount
			}
		}
	}
	bonuses := domainchar.NewEquipmentStatBonuses()
	for prop, amount := range totals {
		unit := float64(tableUnit)
		if percentProps[prop] {
			unit = percentUnit
		}
		bonuses.AddShown(prop, amount/unit)
	}
	return bonuses
}
