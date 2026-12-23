// Open-sourced by BaoLT

// Growing hearts and vessels: taking a heart out of an item, melting hearts into energy, fusing equal
// hearts into the next colour, opening holes and raising a vessel. Money leaves the character before the
// gain is stored and comes back when storing fails. A failed fusion loses its hearts unless a heart
// crystal protected it. The first hole of the first vessel costs nothing in the table. A missing crystal can be bought for gold, one for each try.
package monsterheart

import (
	"context"
	"errors"
	"fmt"

	domainchar "mcgame-server/internal/domain/character"

	"go.uber.org/zap"
)

const (
	vesselLevelMax   = 6
	heartColorMax    = 5
	fuseHeartsMin    = 2
	fuseHeartsMax    = 5
	CrystalGoldPrice = 800
	CrystalItemID    = 5884
)

var (
	ErrUnknownHeart  = errors.New("monsterheart: unknown heart")
	ErrWrongKind     = errors.New("monsterheart: this hole takes another kind")
	ErrHoleClosed    = errors.New("monsterheart: hole is closed")
	ErrHoleOpen      = errors.New("monsterheart: hole is already open")
	ErrTopLevel      = errors.New("monsterheart: already at the highest level")
	ErrNoGold        = errors.New("monsterheart: not enough gold")
	ErrNoCrystal     = errors.New("monsterheart: not enough heart crystals")
	ErrInvalidAmount = errors.New("monsterheart: invalid amount")
	bagNames         = [...]string{"", "ren", "shou", "zhi", "ji", "mo", "lon", "te"}
	fuseRates        = [heartColorMax + 1][fuseHeartsMax + 1]int{1: {2: 25, 3: 50, 4: 75, 5: 100}, 2: {2: 20, 3: 40, 4: 60, 5: 80}, 3: {2: 15, 3: 30, 4: 45, 5: 60}, 4: {2: 10, 3: 20, 4: 30, 5: 40}, 5: {2: 1, 3: 5, 4: 10, 5: 20}}
	diamondColorOf   = map[int]int{0: 0, 1: 1, 6: 2, 11: 3, 16: 4}
)

type Characters interface {
	FindByID(ctx context.Context, id int64) (*domainchar.Character, error)
	Update(ctx context.Context, character *domainchar.Character) error
}

type FuseOrder struct {
	HeartID, Count           int
	All, UseCrystal, UseGold bool
}

type Diamonds struct{ ItemID, Color, Count int }

func (s *State) add(kind, heartID, count int) {
	name := bagNames[kind]
	left := s.Bag[name][heartID].N + count
	if left <= 0 {
		delete(s.Bag[name], heartID)
		return
	}
	s.Bag[name][heartID] = BagEntry{ItemID: heartID, N: left}
}

func (s *Service) kindOf(heartID int) (int, error) {
	if s.catalog == nil {
		return 0, ErrUnknownHeart
	}
	heart := s.catalog.GetMonsterHeart(heartID)
	if heart == nil || int(heart.Type) < 1 || int(heart.Type) >= len(bagNames) {
		return 0, ErrUnknownHeart
	}
	return int(heart.Type), nil
}

func (s *Service) change(ctx context.Context, charID int64, edit func(state *State, char *domainchar.Character) error) (*State, *domainchar.Character, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	state, err := s.Load(ctx, charID)
	if err != nil {
		return nil, nil, err
	}
	char, err := s.characters.FindByID(ctx, charID)
	if err != nil {
		return nil, nil, err
	}
	gold, energy, crystals := char.Gold, char.MonsterHeart, char.MhJingshi
	if err := edit(state, char); err != nil {
		return nil, nil, err
	}
	paid := gold != char.Gold || energy != char.MonsterHeart || crystals != char.MhJingshi
	if paid {
		if err := s.characters.Update(ctx, char); err != nil {
			return nil, nil, err
		}
	}
	if err := s.saveState(ctx, charID, state); err != nil {
		if paid {
			char.Gold, char.MonsterHeart, char.MhJingshi = gold, energy, crystals
			if refundErr := s.characters.Update(ctx, char); refundErr != nil {
				s.logger.Error("monsterheart: payment not given back", zap.Int64("char_id", charID), zap.Error(refundErr))
			}
		}
		return nil, nil, fmt.Errorf("monsterheart: save: %w", err)
	}
	return state, char, nil
}

func (s *Service) Known(heartID int) bool {
	_, err := s.kindOf(heartID)
	return err == nil
}

func (s *Service) AddHearts(ctx context.Context, charID int64, heartID, count int) (*State, int, error) {
	kind, err := s.kindOf(heartID)
	if err != nil {
		return nil, 0, err
	}
	if count < 1 {
		return nil, 0, ErrInvalidAmount
	}
	state, _, err := s.change(ctx, charID, func(state *State, _ *domainchar.Character) error {
		state.add(kind, heartID, count)
		return nil
	})
	return state, kind, err
}

func (s *Service) AddCrystals(ctx context.Context, charID int64, count int) (*domainchar.Character, error) {
	if count < 1 {
		return nil, ErrInvalidAmount
	}
	_, char, err := s.change(ctx, charID, func(_ *State, char *domainchar.Character) error {
		char.MhJingshi += count
		return nil
	})
	return char, err
}

func (s *Service) Melt(ctx context.Context, charID int64, heartID, count int) (*State, *domainchar.Character, int, error) {
	kind, err := s.kindOf(heartID)
	if err != nil {
		return nil, nil, 0, err
	}
	if count < 1 {
		return nil, nil, 0, ErrInvalidAmount
	}
	state, char, err := s.change(ctx, charID, func(state *State, char *domainchar.Character) error {
		if state.Bag[bagNames[kind]][heartID].N < count {
			return ErrItemNotInBag
		}
		state.add(kind, heartID, -count)
		char.MonsterHeart += int(s.catalog.GetMonsterHeart(heartID).Exp) * count
		return nil
	})
	return state, char, kind, err
}

func (s *Service) Fuse(ctx context.Context, charID int64, order FuseOrder) (*State, *domainchar.Character, int, error) {
	kind, err := s.kindOf(order.HeartID)
	if err != nil {
		return nil, nil, 0, err
	}
	if order.Count < fuseHeartsMin || order.Count > fuseHeartsMax {
		return nil, nil, 0, ErrInvalidAmount
	}
	color := int(s.catalog.GetMonsterHeart(order.HeartID).Color)
	if color < 0 || color >= heartColorMax || !s.Known(order.HeartID+1) {
		return nil, nil, 0, ErrTopLevel
	}
	made := 0
	state, char, err := s.change(ctx, charID, func(state *State, char *domainchar.Character) error {
		owned := state.Bag[bagNames[kind]][order.HeartID].N
		tries := owned / order.Count
		if tries < 1 {
			return ErrItemNotInBag
		}
		if !order.All {
			tries = 1
		}
		for try := 0; try < tries; try++ {
			if order.UseCrystal {
				if err := payCrystal(char, order.UseGold); err != nil {
					if try == 0 {
						return err
					}
					break
				}
			}
			if s.roll(percentUnit) < fuseRates[color+1][order.Count] {
				state.add(kind, order.HeartID, -order.Count)
				made++
			} else if !order.UseCrystal {
				state.add(kind, order.HeartID, -order.Count)
			}
		}
		if made > 0 {
			state.add(kind, order.HeartID+1, made)
		}
		return nil
	})
	return state, char, made, err
}

func payCrystal(char *domainchar.Character, useGold bool) error {
	if char.MhJingshi > 0 {
		char.MhJingshi--
		return nil
	}
	if !useGold {
		return ErrNoCrystal
	}
	if char.Gold < CrystalGoldPrice {
		return ErrNoGold
	}
	char.Gold -= CrystalGoldPrice
	return nil
}

func (s *Service) RaiseVessel(ctx context.Context, charID int64, box int) (*State, *domainchar.Character, error) {
	if !IsValidBox(box) {
		return nil, nil, ErrInvalidBox
	}
	return s.change(ctx, charID, func(state *State, char *domainchar.Character) error {
		level := state.HeartBoxLev[box]
		if level >= vesselLevelMax {
			return ErrTopLevel
		}
		vessel := s.catalog.GetHeartVessel(box*10 + level)
		if vessel == nil || vessel.Exp <= 0 || vessel.GoldNum <= 0 {
			return ErrTopLevel
		}
		switch {
		case char.MonsterHeart >= int(vessel.Exp):
			char.MonsterHeart -= int(vessel.Exp)
		case char.Gold >= int64(vessel.GoldNum):
			char.Gold -= int64(vessel.GoldNum)
		default:
			return ErrNoGold
		}
		state.HeartBoxLev[box] = level + 1
		return nil
	})
}

func (s *Service) HoleDiamonds(box, hole int) (Diamonds, error) {
	if !IsValidBox(box) || !IsValidHole(hole) || s.catalog == nil {
		return Diamonds{}, ErrInvalidHole
	}
	tpl := s.catalog.GetHeartHole(box*10 + hole)
	if tpl == nil || tpl.Num < 0 {
		return Diamonds{}, ErrInvalidHole
	}
	if tpl.Num == 0 {
		return Diamonds{}, nil
	}
	color, ok := diamondColorOf[int(tpl.Quality)]
	if !ok {
		return Diamonds{}, ErrInvalidHole
	}
	return Diamonds{ItemID: int(tpl.ItemID), Color: color, Count: int(tpl.Num)}, nil
}

func (s *Service) OpenHole(ctx context.Context, charID int64, box, hole int, withGold bool) (*State, *domainchar.Character, error) {
	if !IsValidBox(box) || !IsValidHole(hole) {
		return nil, nil, ErrInvalidHole
	}
	return s.change(ctx, charID, func(state *State, char *domainchar.Character) error {
		if state.HadActHole[box][hole] != ClosedHole {
			return ErrHoleOpen
		}
		tpl := s.catalog.GetHeartHole(box*10 + hole)
		if tpl == nil {
			return ErrInvalidHole
		}
		if withGold {
			if tpl.Goldnum < 0 || char.Gold < int64(tpl.Goldnum) {
				return ErrNoGold
			}
			char.Gold -= int64(tpl.Goldnum)
		}
		state.HadActHole[box][hole] = EmptySlot
		return nil
	})
}

func (s *Service) IsHoleClosed(ctx context.Context, charID int64, box, hole int) bool {
	state, err := s.Load(ctx, charID)
	return err == nil && state.HadActHole[box][hole] == ClosedHole
}

func (s *Service) AggregateCharacterStatBonuses(ctx context.Context, charID int64) domainchar.EquipmentStatBonuses {
	state, err := s.Load(ctx, charID)
	if err != nil || s.catalog == nil {
		return domainchar.NewEquipmentStatBonuses()
	}
	return Bonuses(s.catalog, state)
}

func (s *Service) KindOf(heartID int) int {
	kind, _ := s.kindOf(heartID)
	return kind
}
