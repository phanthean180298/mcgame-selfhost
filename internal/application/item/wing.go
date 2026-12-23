// Wing rules (equipment kind 13), taken from the client's own tables and the guide texts in its wing panel.
// Holes alternate: odd ones feed the player, even ones the pet, so the client reads holeNum as two digits.
package item

import (
	"context"
	"math/rand"
	"strconv"

	"mcgame-server/internal/domain/item"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	WingKind             = 13
	WingStarItemID       = 2906
	WingHoleItemID       = 2907
	WingPrefixItemID     = 2937
	WingBindItemID       = 2843
	WingBindItemCount    = 10
	WingHoleCost         = 50000
	WingPrefixCost       = 50000
	WingBindCost         = 30000
	WingStarMax          = 10
	wingMaxColor         = 4
	wingBindMinColor     = 2
	wingBindQuality      = 20
	wingUnmixableID      = 1675
	wingOtherKindPenalty = 5
	wingJoinCount        = 4
	wingMaxNewHoles      = 4
)

var (
	wingHoleItemCounts   = [5]int{1, 5, 25, 125, 625}
	wingMaxHoles         = [5]int{4, 4, 4, 6, 10}
	wingPrefixItemCounts = map[int]int{3: 5, 4: 15}
	wingJoinRates        = [4]int{100, 80, 50, 30}
	wingStarRates        = [11]int{100, 100, 100, 90, 80, 70, 60, 50, 30, 30, 30}
	wingSeniorRates      = map[int][]int{
		2: {50, 53, 58, 65, 74, 85, 100},
		3: {30, 33, 36, 40, 44, 49, 54, 60, 66, 73, 81, 90, 100},
	}
)

func (s *Service) IsWing(it *item.Item) bool {
	if it == nil || !it.IsEquipment() {
		return false
	}
	tpl := s.GetEquipmentTemplate(it.TemplateID)
	return tpl != nil && int(tpl.Kind) == WingKind
}

func WingColor(it *item.Item) int {
	return item.EquipmentDisplayColorFromColorCode(it.ColorCode)
}

func wingHoleDigits(holes int) int {
	return (holes+1)/2*10 + holes/2
}

func WingHoleCostFor(it *item.Item) (int, bool) {
	holes := GetDrilledHoleCount(it.Properties)
	if holes >= wingMaxHoles[WingColor(it)] {
		return 0, false
	}
	return wingHoleItemCounts[holes/2], true
}

func WingPrefixCostFor(it *item.Item) (int, bool) {
	count, ok := wingPrefixItemCounts[WingColor(it)]
	return count, ok
}

func WingCanChangeBind(it *item.Item) bool {
	return WingColor(it) >= wingBindMinColor
}

func WingStarRate(star, count int) int {
	if star < 0 || star >= WingStarMax {
		return 0
	}
	return min(100, wingStarRates[star+1]*count/5)
}

func WingHasFeathers(it *item.Item) bool {
	for slot := 1; slot <= MaxHoles; slot++ {
		if GetHoleGemTemplateID(it.Properties, slot) > 0 {
			return true
		}
	}
	return false
}

func WingJoinRate(main *item.Item, others []*item.Item) (int, bool) {
	color := WingColor(main)
	if color >= wingMaxColor || len(others) != wingJoinCount {
		return 0, false
	}
	rate, mixed, unmixable := wingJoinRates[color], false, main.TemplateID == wingUnmixableID
	for _, other := range others {
		if WingColor(other) != color {
			return 0, false
		}
		if other.TemplateID != main.TemplateID {
			rate -= wingOtherKindPenalty
			mixed = true
		}
		unmixable = unmixable || other.TemplateID == wingUnmixableID
	}
	return rate, !mixed || !unmixable
}

func WingSeniorJoinRate(main *item.Item, others []*item.Item) (int, bool) {
	color := WingColor(main)
	rates, ok := wingSeniorRates[color]
	index := len(others) - wingJoinCount
	if !ok || index < 0 || index >= len(rates) {
		return 0, false
	}
	for _, other := range others {
		if WingColor(other) != color || other.TemplateID != main.TemplateID {
			return 0, false
		}
	}
	return rates[index], true
}

func (s *Service) RollWing(source *item.Item, templateID, color int) *item.Item {
	rolled := s.rollByColor(source, templateID, color)
	if rolled != nil {
		rolled.Properties["bindMainPropNum1"], rolled.Properties["bindMainPropNum2"] = s.RollWingBind(templateID)
	}
	return rolled
}

func (s *Service) RollWingBind(templateID int) (int, int) {
	return s.rollBind(templateID, wingBindQuality)
}

func AddNewWingHoles(it *item.Item) {
	holes := rand.Intn(wingMaxNewHoles) + 1
	for slot := 1; slot <= holes; slot++ {
		if !isHoleDrilled(it.Properties, slot) {
			it.Properties["t"+strconv.Itoa(slot)] = 0
		}
	}
}

func (s *Service) SaveWing(ctx context.Context, charID int64, wing *item.Item) (*item.Item, error) {
	if !s.IsWing(wing) {
		return nil, pkgerrors.ErrInvalidInput
	}
	return s.saveEquipment(ctx, charID, wing)
}
