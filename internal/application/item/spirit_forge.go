// Kỳ Linh: three extra stat lines on equipment of level 150 and above, kept as JSON text in the item's "flag2".
// The client knows which stats each place can get but not how high they go: the highest values, the odds and the
// single use of a stat in one item are guesses. Every line lies between a tenth of its highest value and all of it.
// Full lines on worn equipment raise all Kỳ Linh values (2/4/6/8/10/12 full lines give 2/5/8/12/16/20%).
// The four final damage stats are kept as a fraction of one: the client shows 0.02 as 2%.
package item

import (
	"encoding/json"
	"math"
	"math/rand"
	"strconv"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
)

const (
	SpiritStoneID    = 5974
	SpiritStoneGold  = 6
	SpiritForgeCost  = 4
	spiritRecastCost = 6
	spiritLockCost   = 5
	spiritLevel      = 150
	SpiritLines      = 3
	spiritFullChance = 0.02
	spiritLowest     = 0.1
)

type SpiritLine struct {
	Stat  int     `json:"t"`
	Value float64 `json:"v"`
	Max   float64 `json:"max"`
}

var spiritMax = map[int]float64{
	1: 3000, 2: 2000, 4: 500, 5: 500, 6: 1200, 7: 1200, 11: 200,
	8: 0.5, 9: 0.5, 13: 0.5, 14: 0.5, 31: 0.5, 32: 0.3, 34: 0.3, 58: 0.3, 61: 0.3, 71: 0.3, 72: 0.3,
	59: 0.02, 60: 0.02, 62: 0.02, 63: 0.02,
}

var spiritFractions = map[int]bool{59: true, 60: true, 62: true, 63: true}

var spiritStats = [][]int{
	{32, 71, 62, 63, 1, 58, 9, 6, 7, 2},
	{62, 63, 11, 72, 59, 60, 31, 9, 6, 7, 2},
	{32, 13, 4, 5, 72, 58, 34, 6, 7, 2},
	{14, 32, 4, 5, 8, 59, 60, 6, 7, 2},
	{14, 32, 4, 5, 8, 58, 61, 31, 6, 7, 2},
	{71, 13, 11, 1, 58, 61, 6, 7, 2, 34},
}

var spiritFullBonus = []struct {
	lines int
	ratio float64
}{{12, 0.20}, {10, 0.16}, {8, 0.12}, {6, 0.08}, {4, 0.05}, {2, 0.02}}

func spiritPlace(kind, kindType int) int {
	switch {
	case kind == 1 || kind == 2:
		return 0
	case kind == 4 && (kindType == 400 || kindType == 401):
		return 1
	case kind == 4 && (kindType == 402 || kindType == 403):
		return 2
	case kind == 3 && kindType >= 300 && kindType <= 305:
		return 3 + (kindType-300)/2
	}
	return -1
}

func (s *Service) spiritStatsOf(it *item.Item) []int {
	if it == nil || !it.IsEquipment() {
		return nil
	}
	tpl := s.GetEquipmentTemplate(it.TemplateID)
	if tpl == nil || int(tpl.ReqLevel) < spiritLevel {
		return nil
	}
	place := spiritPlace(int(tpl.Kind), int(tpl.Type))
	if place < 0 {
		return nil
	}
	return spiritStats[place]
}

func SpiritLinesOf(it *item.Item) []SpiritLine {
	text, _ := it.Properties["flag2"].(string)
	saved := map[string]SpiritLine{}
	if text == "" || json.Unmarshal([]byte(text), &saved) != nil {
		return nil
	}
	lines := make([]SpiritLine, SpiritLines)
	for i := range lines {
		line, ok := saved[strconv.Itoa(i)]
		if !ok || line.Max <= 0 {
			return nil
		}
		lines[i] = line
	}
	return lines
}

func SpiritWire(lines []SpiritLine) interface{} {
	if lines == nil {
		return nil
	}
	wire := make(map[string]interface{}, len(lines))
	for i, line := range lines {
		wire[strconv.Itoa(i)] = map[string]interface{}{"t": line.Stat, "v": line.Value, "max": line.Max}
	}
	return wire
}

func SpiritRecastPrice(locks [SpiritLines]bool) (int, bool) {
	price, locked := spiritRecastCost, 0
	for _, lock := range locks {
		if lock {
			price += spiritLockCost
			locked++
		}
	}
	return price, locked < SpiritLines
}

func rollSpiritLine(stat int) SpiritLine {
	highest := spiritMax[stat]
	share := 1.0
	if rand.Float64() >= spiritFullChance {
		share = spiritLowest + (1-spiritLowest)*math.Pow(rand.Float64(), 3)
	}
	value := highest * share
	if highest >= 1 {
		value = math.Floor(value)
	} else {
		value = math.Floor(value*1000) / 1000
	}
	return SpiritLine{Stat: stat, Value: value, Max: highest}
}

func (s *Service) RollSpirit(it *item.Item, locks [SpiritLines]bool) *item.Item {
	stats := s.spiritStatsOf(it)
	if stats == nil {
		return nil
	}
	old := SpiritLinesOf(it)
	taken := map[int]bool{}
	for i, line := range old {
		if locks[i] {
			taken[line.Stat] = true
		}
	}
	free := make([]int, 0, len(stats))
	for _, place := range rand.Perm(len(stats)) {
		if !taken[stats[place]] {
			free = append(free, stats[place])
		}
	}
	lines := map[string]SpiritLine{}
	for i := 0; i < SpiritLines; i++ {
		if old != nil && locks[i] {
			lines[strconv.Itoa(i)] = old[i]
			continue
		}
		lines[strconv.Itoa(i)] = rollSpiritLine(free[0])
		free = free[1:]
	}
	text, err := json.Marshal(lines)
	if err != nil {
		return nil
	}
	changed := cloneEquipment(it)
	changed.Properties["flag2"] = string(text)
	return changed
}

func (s *Service) CanForgeSpirit(it *item.Item) bool {
	return s.spiritStatsOf(it) != nil
}

func aggregateSpiritStats(worn []*item.Item, bonuses *character.EquipmentStatBonuses) {
	sum, full := map[int]float64{}, 0
	for _, it := range worn {
		for _, line := range SpiritLinesOf(it) {
			sum[line.Stat] += line.Value
			if line.Value >= line.Max {
				full++
			}
		}
	}
	ratio := 1.0
	for _, step := range spiritFullBonus {
		if full >= step.lines {
			ratio += step.ratio
			break
		}
	}
	for stat, value := range sum {
		if spiritFractions[stat] {
			value *= 100
		}
		bonuses.AddShown(stat, value*ratio)
	}
}
