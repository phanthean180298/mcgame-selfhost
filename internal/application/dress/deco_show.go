// Open-sourced by BaoLT

// Decoration shapes on the four spirit vessels: buying one with gold, wearing it, hiding it and choosing
// its look. The second look opens at vessel level 30 and the third at 50. The client reads the owned
// shapes from activeFlag as {r:{},s:{id:1}}, where 1 means "for ever". Vessels, owned shapes and the
// character runes (odd places, the even ones belong to the pet) add their stats to the character. Whole sets add more, see
// deco_suit.go.
package dress

import (
	"context"
	"errors"
	"maps"
	"regexp"
	"slices"
	"strconv"
	"strings"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const (
	secondLookLevel = 30
	thirdLookLevel  = 50
	firstLook       = 1
	thirdLook       = 3
	percentUnit     = 10000
)

var (
	ErrDecoShowUnknown  = errors.New("deco: unknown shape")
	ErrDecoShowOwned    = errors.New("deco: shape already active")
	ErrDecoShowNotOwned = errors.New("deco: shape not active")
	ErrDecoShowNotSold  = errors.New("deco: shape is not sold for gold")
	ErrDecoShowNoGold   = errors.New("deco: not enough gold")
	ErrDecoShowLook     = errors.New("deco: look not open")

	shapeList  = regexp.MustCompile(`["']?s["']?\s*:\s*\{([^}]*)\}`)
	shapeEntry = regexp.MustCompile(`["']?(\d+)["']?\s*:\s*["']?(\d+)["']?`)
)

func (s *DecoHoleService) ShownDecorations(ctx context.Context, charID int64) map[string]interface{} {
	state, err := s.loadState(ctx, charID)
	if err != nil || state == nil {
		return nil
	}
	shown := map[string]interface{}{}
	for position, hole := range state.Positions {
		if hole == nil || hole.Did <= 0 || hole.IsShow == 0 {
			continue
		}
		shown[strconv.Itoa(position)] = map[string]interface{}{
			"position": strconv.Itoa(position),
			"did":      strconv.FormatInt(hole.Did, 10),
			"showLvl":  strconv.Itoa(max(hole.ShowLvl, firstLook)),
			"isShow":   strconv.Itoa(hole.IsShow),
		}
	}
	return shown
}

func ownedShapes(flag string) map[string]string {
	owned := map[string]string{}
	list := shapeList.FindStringSubmatch(flag)
	if list == nil {
		return owned
	}
	for _, entry := range shapeEntry.FindAllStringSubmatch(list[1], -1) {
		owned[entry[1]] = entry[2]
	}
	return owned
}

func withShape(flag string, id int) string {
	owned := ownedShapes(flag)
	owned[strconv.Itoa(id)] = "1"
	entries := make([]string, 0, len(owned))
	for _, key := range slices.Sorted(maps.Keys(owned)) {
		entries = append(entries, key+":"+owned[key])
	}
	list := "s:{" + strings.Join(entries, ",") + "}"
	if shapeList.MatchString(flag) {
		return shapeList.ReplaceAllLiteralString(flag, list)
	}
	return "{r:{}," + list + "}"
}

func highestLook(level int) int {
	switch {
	case level >= thirdLookLevel:
		return thirdLook
	case level >= secondLookLevel:
		return 2
	default:
		return firstLook
	}
}

func (s *DecoHoleService) holeLevel(hole *HolePosition) int {
	if tpl := s.gameDataMgr.GetDecoHole(int(hole.Hid)); tpl != nil {
		return int(tpl.Level)
	}
	return 0
}

func (s *DecoHoleService) shape(position, id int) (*models.DecoShowTemplate, error) {
	tpl := s.gameDataMgr.GetDecoShow(id)
	if tpl == nil || int(tpl.Position) != position {
		return nil, ErrDecoShowUnknown
	}
	return tpl, nil
}

func (s *DecoHoleService) changeHole(ctx context.Context, charID int64, position int, edit func(hole *HolePosition) error) (*DecoHoleState, error) {
	s.showMu.Lock()
	defer s.showMu.Unlock()
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, err
	}
	hole := state.Positions[position]
	if hole == nil {
		return nil, ErrDecoHoleInvalidPosition
	}
	if err := edit(hole); err != nil {
		return nil, err
	}
	return state, s.saveState(ctx, charID, state)
}

func (s *DecoHoleService) ActivateShow(ctx context.Context, charID int64, id, position int) (*DecoHoleState, int64, error) {
	tpl, err := s.shape(position, id)
	if err != nil {
		return nil, 0, err
	}
	price := int(tpl.ActiveGold)
	if price <= 0 {
		return nil, 0, ErrDecoShowNotSold
	}
	var char *domainchar.Character
	state, err := s.changeHole(ctx, charID, position, func(hole *HolePosition) error {
		if _, owned := ownedShapes(hole.ActiveFlag)[strconv.Itoa(id)]; owned {
			return ErrDecoShowOwned
		}
		buyer, err := s.charRepo.FindByID(ctx, charID)
		if err != nil {
			return err
		}
		if buyer.Gold < int64(price) {
			return ErrDecoShowNoGold
		}
		buyer.Gold -= int64(price)
		if err := s.charRepo.Update(ctx, buyer); err != nil {
			return err
		}
		char = buyer
		hole.ActiveFlag = withShape(hole.ActiveFlag, id)
		return nil
	})
	if err != nil && char != nil {
		char.Gold += int64(price)
		if refundErr := s.charRepo.Update(ctx, char); refundErr != nil {
			s.logger.Error("deco shape gold not returned", zap.Int64("character_id", charID), zap.Int("gold", price), zap.Error(refundErr))
		}
	}
	if err != nil {
		return nil, 0, err
	}
	return state, char.Gold, nil
}

func (s *DecoHoleService) WearShow(ctx context.Context, charID int64, id, position int, on bool) (*DecoHoleState, error) {
	if _, err := s.shape(position, id); err != nil {
		return nil, err
	}
	return s.changeHole(ctx, charID, position, func(hole *HolePosition) error {
		if _, owned := ownedShapes(hole.ActiveFlag)[strconv.Itoa(id)]; !owned {
			return ErrDecoShowNotOwned
		}
		if !on {
			if hole.Did == int64(id) {
				hole.Did, hole.IsShow = 0, 0
			}
			return nil
		}
		hole.Did, hole.IsShow = int64(id), 1
		return nil
	})
}

func (s *DecoHoleService) SetShowVisible(ctx context.Context, charID int64, position int, visible bool) (*DecoHoleState, error) {
	return s.changeHole(ctx, charID, position, func(hole *HolePosition) error {
		hole.IsShow = 0
		if visible {
			hole.IsShow = 1
		}
		return nil
	})
}

func (s *DecoHoleService) SetShowLook(ctx context.Context, charID int64, position, look int) (*DecoHoleState, error) {
	return s.changeHole(ctx, charID, position, func(hole *HolePosition) error {
		if look < firstLook || look > highestLook(s.holeLevel(hole)) {
			return ErrDecoShowLook
		}
		hole.ShowLvl = look
		return nil
	})
}

func (s *DecoHoleService) AggregateCharacterStatBonuses(ctx context.Context, charID int64) domainchar.EquipmentStatBonuses {
	bonuses := domainchar.NewEquipmentStatBonuses()
	state, err := s.loadState(ctx, charID)
	if err != nil {
		s.logger.Warn("deco bonuses not read", zap.Int64("character_id", charID), zap.Error(err))
		return bonuses
	}
	for _, hole := range state.Positions {
		if tpl := s.gameDataMgr.GetDecoHole(int(hole.Hid)); tpl != nil {
			addDecoProps(&bonuses, tpl.Per, [4]float64{tpl.PropType1, tpl.PropType2, tpl.PropType3, tpl.PropType4}, [4]float64{tpl.PropNum1, tpl.PropNum2, tpl.PropNum3, tpl.PropNum4})
		}
		for key := range ownedShapes(hole.ActiveFlag) {
			id, err := strconv.Atoi(key)
			if err != nil {
				continue
			}
			if tpl := s.gameDataMgr.GetDecoShow(id); tpl != nil {
				addDecoProps(&bonuses, tpl.Per, [4]float64{tpl.PropType1, tpl.PropType2, tpl.PropType3, tpl.PropType4}, [4]float64{tpl.PropNum1, tpl.PropNum2, tpl.PropNum3, tpl.PropNum4})
			}
		}
		for i := 0; i < len(hole.R); i += 2 {
			if tpl := s.gameDataMgr.GetDecoRune(hole.R[i]); tpl != nil {
				bonuses.AddShown(int(tpl.PropType), runeShownValue(int(tpl.PropType), tpl.PropNum))
			}
		}
	}
	addSuitBonuses(&bonuses, state.OwnedShapes())
	return bonuses
}

func (state *DecoHoleState) OwnedShapes() map[string]interface{} {
	owned := map[string]interface{}{}
	for _, hole := range state.Positions {
		for key := range ownedShapes(hole.ActiveFlag) {
			if id, err := strconv.Atoi(key); err == nil {
				owned[key] = id
			}
		}
	}
	return owned
}

func addDecoProps(bonuses *domainchar.EquipmentStatBonuses, per float64, types, amounts [4]float64) {
	for i, propType := range types {
		amount := amounts[i]
		if per != 0 {
			amount /= percentUnit
		}
		bonuses.AddShown(int(propType), amount)
	}
}
