// Sublimation of character and pet equipment (levels 1 to 50): extra properties, and damage or protection
// against one element. The state is the JSON text in the item's "flag", which the client reads itself.
// A failed try raises the chance of the next one until a try succeeds. The chances are tables of rates.go.
package item

import (
	"context"
	"encoding/json"
	"math/rand"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
)

const (
	SublimeItemID         = 4841
	RestrainItemID        = 4842
	RestrainGold          = 5
	SublimeMaxLevel       = 50
	sublimeCharacterLevel = 50
	sublimeQuality        = item.BestQuality
	sublimePetColor       = 3
	sublimeFailBonus      = 1
	magicWeaponKind       = 8
	elementCount          = 6
)

var attackPositions = map[int]bool{3: true, 6: true, 7: true, 8: true, 9: true, 11: true, 50: true, 51: true, 52: true, 56: true}

type Sublimation struct {
	Level   int `json:"sublimeId"`
	Bonus   int `json:"sublimeAdd"`
	Element int `json:"sublimeElement"`
}

type ElementBonuses struct {
	Attack  [elementCount + 1]float64
	Defence [elementCount + 1]float64
}

func SublimationOf(it *item.Item) Sublimation {
	var state Sublimation
	text, _ := it.Properties["flag"].(string)
	if text == "" || json.Unmarshal([]byte(text), &state) != nil {
		return Sublimation{}
	}
	state.Level = min(max(state.Level, 0), SublimeMaxLevel)
	if state.Element < 0 || state.Element > elementCount {
		state.Element = 0
	}
	return state
}

func (state Sublimation) Flag() string {
	text, err := json.Marshal(state)
	if err != nil {
		return ""
	}
	return string(text)
}

func sublimationRow(data *gamedata.Manager, tpl *models.EquiptTemplateTemplate, level int) *models.SublimationTemplate {
	if data == nil || tpl == nil || level < 1 {
		return nil
	}
	if int(tpl.Kind) != petEquipKind {
		return data.GetSublimation(level)
	}
	if row := data.GetSublimationPet(level); row != nil {
		shared := models.SublimationTemplate(*row)
		return &shared
	}
	return nil
}

func (s *Service) CanSublime(it *item.Item, pet bool) bool {
	tpl := s.sublimeTemplate(it)
	if tpl == nil || !it.IsBound || (int(tpl.Kind) == petEquipKind) != pet {
		return false
	}
	if pet {
		return EquipmentColor(it) >= sublimePetColor
	}
	return int(tpl.ReqLevel) >= sublimeCharacterLevel && equipPropertyInt(it.Properties, "q") >= sublimeQuality
}

func (s *Service) sublimeTemplate(it *item.Item) *models.EquiptTemplateTemplate {
	if it == nil || !it.IsEquipment() {
		return nil
	}
	tpl := s.GetEquipmentTemplate(it.TemplateID)
	if tpl == nil || int(tpl.Kind) == WingKind || int(tpl.Kind) == magicWeaponKind {
		return nil
	}
	return tpl
}

func (s *Service) SublimeCost(it *item.Item) (count, rate int, ok bool) {
	state := SublimationOf(it)
	tpl := s.sublimeTemplate(it)
	row := sublimationRow(s.gameDataRec, tpl, state.Level+1)
	if row == nil || state.Level >= SublimeMaxLevel {
		return 0, 0, false
	}
	count = int(row.ItemNum2)
	if attackPositions[int(tpl.Position)] {
		count = int(row.ItemNum1)
	}
	rates := sublimeRates
	if int(tpl.Kind) == petEquipKind {
		rates = sublimePetRates
	}
	return count, rates.Rate(state.Level) + state.Bonus, count > 0
}

func TrySublime(it *item.Item, rate int) (*item.Item, bool) {
	state := SublimationOf(it)
	success := rand.Intn(100) < rate
	if success {
		state.Level, state.Bonus = state.Level+1, 0
	} else {
		state.Bonus += sublimeFailBonus
	}
	return withSublimation(it, state), success
}

func ChangeSublimeElement(it *item.Item, element int) (*item.Item, bool) {
	state := SublimationOf(it)
	if state.Level < 1 || element < 1 || element > elementCount || element == state.Element {
		return nil, false
	}
	state.Element = element
	return withSublimation(it, state), true
}

func withSublimation(it *item.Item, state Sublimation) *item.Item {
	changed := cloneEquipment(it)
	changed.Properties["flag"] = state.Flag()
	return changed
}

func (s *Service) SaveSublimation(ctx context.Context, charID int64, changed *item.Item) (*item.Item, error) {
	return s.saveEquipment(ctx, charID, changed)
}

func (s *Service) SublimationProps(it *item.Item) [][2]int {
	tpl := s.sublimeTemplate(it)
	if tpl == nil {
		return nil
	}
	return SublimationProps(s.gameDataRec, tpl, SublimationOf(it).Level)
}

func SublimationProps(data *gamedata.Manager, tpl *models.EquiptTemplateTemplate, level int) [][2]int {
	row := sublimationRow(data, tpl, level)
	if row == nil {
		return nil
	}
	if attackPositions[int(tpl.Position)] {
		return [][2]int{{int(row.Prop1), int(row.PropNum1)}, {int(row.Prop2), int(row.PropNum2)}}
	}
	return [][2]int{{int(row.Prop3), int(row.PropNum3)}, {int(row.Prop4), int(row.PropNum4)}}
}

func (s *Service) aggregateSublimationStats(eq *item.Item, bonuses *character.EquipmentStatBonuses) {
	for _, prop := range s.SublimationProps(eq) {
		addEquipmentPropBonus(bonuses, prop[0], prop[1])
	}
}

func (s *Service) CharacterElementBonuses(ctx context.Context, charID int64) ElementBonuses {
	worn, err := s.GetEquipment(ctx, charID)
	if err != nil {
		return ElementBonuses{}
	}
	return s.sumElementBonuses(worn)
}

func (s *Service) ElementBonusesOf(ctx context.Context, charID int64, itemIDs []int64) ElementBonuses {
	worn := make([]*item.Item, 0, len(itemIDs))
	for _, id := range itemIDs {
		if it, err := s.GetItemByID(ctx, charID, id); err == nil {
			worn = append(worn, it)
		}
	}
	return s.sumElementBonuses(worn)
}

func (s *Service) sumElementBonuses(worn []*item.Item) ElementBonuses {
	var total ElementBonuses
	for _, it := range worn {
		tpl := s.sublimeTemplate(it)
		if tpl == nil {
			continue
		}
		state := SublimationOf(it)
		row := sublimationRow(s.gameDataRec, tpl, state.Level)
		if row == nil || state.Element == 0 {
			continue
		}
		if attackPositions[int(tpl.Position)] {
			total.Attack[state.Element] += row.ElementNum
		} else {
			total.Defence[state.Element] += row.ElementNum
		}
	}
	return total
}
