// What the next level of a vessel and the next protected fusion cost in gold. A vessel takes energy first, a fusion
// takes the crystals in the purse first. A protected fusion keeps its hearts when it fails, so only gold can be lost.
// The level of a fusion is the number of hearts of the next colour, and it is done when too few hearts are left.
package monsterheart

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/autorise"
	domainchar "mcgame-server/internal/domain/character"
)

func (s *Service) autoRiseState(ctx context.Context, charID int64) (*State, *domainchar.Character, error) {
	state, err := s.Load(ctx, charID)
	if err != nil {
		return nil, nil, err
	}
	char, err := s.characters.FindByID(ctx, charID)
	if err == nil && char == nil {
		err = fmt.Errorf("monsterheart: character %d is missing", charID)
	}
	return state, char, err
}

func (s *Service) AutoRiseVessel(ctx context.Context, charID int64, box int) (autorise.View, error) {
	if !IsValidBox(box) {
		return autorise.View{}, ErrInvalidBox
	}
	state, char, err := s.autoRiseState(ctx, charID)
	if err != nil {
		return autorise.View{}, err
	}
	level := state.HeartBoxLev[box]
	view := autorise.View{Level: level, Most: vesselLevelMax, Purse: char.Gold, Mark: fmt.Sprint(level)}
	if view.Done() {
		return view, nil
	}
	vessel := s.catalog.GetHeartVessel(box*10 + level)
	if vessel == nil || vessel.Exp <= 0 || vessel.GoldNum <= 0 {
		view.Most = level
		return view, nil
	}
	if char.MonsterHeart < int(vessel.Exp) {
		view.Price = int64(vessel.GoldNum)
	}
	return view, nil
}

func (s *Service) AutoRiseFusion(ctx context.Context, charID int64, heartID, count int) (autorise.View, error) {
	kind, err := s.kindOf(heartID)
	if err != nil {
		return autorise.View{}, err
	}
	if count < fuseHeartsMin || count > fuseHeartsMax {
		return autorise.View{}, ErrInvalidAmount
	}
	if color := int(s.catalog.GetMonsterHeart(heartID).Color); color < 0 || color >= heartColorMax || !s.Known(heartID+1) {
		return autorise.View{}, ErrTopLevel
	}
	state, char, err := s.autoRiseState(ctx, charID)
	if err != nil {
		return autorise.View{}, err
	}
	bag := state.Bag[bagNames[kind]]
	owned, made := bag[heartID].N, bag[heartID+1].N
	view := autorise.View{Level: made, Most: made + owned/count, Purse: char.Gold, Mark: fmt.Sprint(owned, made, char.MhJingshi, char.Gold)}
	if char.MhJingshi <= 0 {
		view.Price = CrystalGoldPrice
	}
	return view, nil
}
