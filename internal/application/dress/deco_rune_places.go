// Open-sourced by BaoLT

// Rune places on a spirit vessel. They open in pairs, one for the character (odd) and
// one for the pet (even), at vessel levels 5, 10, 15, 20, 25, 30, 40 and 50, as the
// client's hints say. The client draws a place only when activeFlag lists it as
// r:[1,1,0,...], so the list is worked out from the vessel level each time. The panel
// shows one value per property, so a vessel takes one rune per property for each side.
package dress

import (
	"context"
	"errors"
	"strings"

	domainpet "mcgame-server/internal/domain/pet"
)

const runePlaces = 16

var (
	ErrRunePlaceClosed = errors.New("Hồn Khí chưa đủ cấp để mở ô phù văn này")
	ErrRunePlaceTaken  = errors.New("Ô này đã có phù văn, hãy tháo ra trước")
	ErrRuneSameProp    = errors.New("Hồn Khí này đã có phù văn cùng thuộc tính")

	runePairLevels = [runePlaces / 2]int{5, 10, 15, 20, 25, 30, 40, 50}

	wholeRuneProps = map[int]bool{1: true, 4: true, 5: true, 6: true, 7: true, 11: true}
	shareRuneProps = map[int]bool{34: true, 59: true, 60: true, 62: true, 63: true}
)

func runePlaceOpen(level, slotIdx int) bool {
	return level >= runePairLevels[slotIdx/2]
}

func runePlaceList(level int) string {
	open := make([]string, runePlaces)
	for i := range open {
		open[i] = "0"
		if runePlaceOpen(level, i) {
			open[i] = "1"
		}
	}
	return "r:[" + strings.Join(open, ",") + "]"
}

func withRunePlaces(flag string, level int) string {
	return strings.Replace(flag, "r:{}", runePlaceList(level), 1)
}

func (s *DecoHoleService) withLevels(state *DecoHoleState) *DecoHoleState {
	for _, hole := range state.Positions {
		hole.level = s.holeLevel(hole)
	}
	return state
}

func (s *DecoHoleService) checkRunePlace(hole *HolePosition, slotIdx, runeID int) error {
	if !runePlaceOpen(s.holeLevel(hole), slotIdx) {
		return ErrRunePlaceClosed
	}
	if hole.R[slotIdx] != 0 {
		return ErrRunePlaceTaken
	}
	added := s.gameDataMgr.GetDecoRune(runeID)
	for i := slotIdx % 2; added != nil && i < runePlaces; i += 2 {
		if worn := s.gameDataMgr.GetDecoRune(hole.R[i]); worn != nil && worn.PropType == added.PropType {
			return ErrRuneSameProp
		}
	}
	return nil
}

func (s *DecoHoleService) PetRuneBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses {
	bonuses := domainpet.NewSkillStatBonuses()
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return bonuses
	}
	for _, hole := range state.Positions {
		for i := 1; i < runePlaces; i += 2 {
			tpl := s.gameDataMgr.GetDecoRune(hole.R[i])
			if tpl == nil {
				continue
			}
			prop := int(tpl.PropType)
			bonuses.AddFeatureProp(prop, runeShownValue(prop, tpl.PropNum))
		}
	}
	return bonuses
}

func runeShownValue(prop int, number float64) float64 {
	switch {
	case wholeRuneProps[prop]:
		return number
	case shareRuneProps[prop]:
		return number / 100
	default:
		return number / percentUnit
	}
}
