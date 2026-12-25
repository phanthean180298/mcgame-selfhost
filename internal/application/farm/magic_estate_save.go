// Rules shared by every change to a manor: who may act, and how a change is saved. Changes run one at
// a time, so stealing and harvesting the same mineral cannot both succeed. Only the owner's money is
// ever written, never the character of a manor that is being robbed.
package farm

import (
	"context"
	"errors"
	"time"

	domainfarm "mcgame-server/internal/domain/farm"
)

const magicEstateMinLevel = 20

func (s *MagicEstateService) ownEstate(ctx context.Context, characterID int64) (*MagicEstateView, error) {
	view, err := s.GetEstateView(ctx, characterID)
	if err != nil {
		return nil, err
	}
	if view.Character.Level < magicEstateMinLevel {
		return nil, ErrMagicEstateLevelTooLow
	}
	return view, nil
}

func (s *MagicEstateService) requireFriend(ctx context.Context, characterID, otherID int64) error {
	if s.friendRepo == nil {
		return ErrMagicEstateUnavailable
	}
	friends, err := s.friendRepo.FindFriends(ctx, characterID)
	if err != nil {
		return err
	}
	for _, friend := range friends {
		if friend != nil && friend.OtherID == otherID {
			return nil
		}
	}
	return ErrMagicEstateNotFriend
}

func (s *MagicEstateService) saveSpending(ctx context.Context, view *MagicEstateView, cost int64) error {
	view.Character.MoneyBind -= cost
	if err := s.charRepo.Update(ctx, view.Character); err != nil {
		view.Character.MoneyBind += cost
		return err
	}
	if err := s.saveProfile(ctx, view); err != nil {
		view.Character.MoneyBind += cost
		return errors.Join(err, s.charRepo.Update(ctx, view.Character))
	}
	return nil
}

func (s *MagicEstateService) saveProfile(ctx context.Context, view *MagicEstateView) error {
	view.Profile.Normalize(view.Character.Level, time.Now())
	return s.estateRepo.Upsert(ctx, view.Profile)
}

func (s *MagicEstateService) TakeFarmBagSlot(ctx context.Context, characterID int64, slotIndex int) (*domainfarm.MagicEstateBagSlot, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	view, err := s.GetEstateView(ctx, characterID)
	if err != nil {
		return nil, err
	}
	slot := view.Profile.Bag[slotIndex]
	if slot == nil {
		return nil, nil
	}
	delete(view.Profile.Bag, slotIndex)
	if err := s.saveProfile(ctx, view); err != nil {
		return nil, err
	}
	return slot, nil
}

func (s *MagicEstateService) PutInFarmBag(ctx context.Context, characterID int64, templateID, amount, colorCode int) (*domainfarm.MagicEstateBagSlot, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	view, err := s.GetEstateView(ctx, characterID)
	if err != nil {
		return nil, err
	}
	slot := upsertFarmBagSlot(view.Profile, templateID, amount, colorCode)
	if err := s.saveProfile(ctx, view); err != nil {
		return nil, err
	}
	return slot, nil
}

func magicEstateExpCapped(exp int) bool {
	if exp >= domainfarm.MagicEstateMaxExp {
		return true
	}
	for _, cfg := range magicEstateLevelConfigs {
		if exp == cfg.Exp {
			return true
		}
	}
	return false
}
