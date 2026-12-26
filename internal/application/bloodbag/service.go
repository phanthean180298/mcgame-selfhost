// Reserve of health and magic for the character and the battle pet, bought for gold and used after a battle.
// Not connected in cmd/gameserver: everybody is healed for free after a battle (the owner, 26 December 2026).
// Slots: 1 character HP, 2 character MP, 3 pet HP, 4 pet MP. Points leave the reserve before anyone is healed.
package bloodbag

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"mcgame-server/internal/domain/activity"
)

const (
	CharacterHP   = 1
	CharacterMP   = 2
	PetHP         = 3
	PetMP         = 4
	Capacity      = 10000000
	pointsPerGold = 5000
	activityKey   = "blood_bag"
	empty         = "|0|0|0|0"
)

var (
	ErrInvalidAmount = errors.New("invalid blood bag amount")
	ErrRetry         = errors.New("blood bag changed at the same time")
)

type Reserve [5]int64

func (r Reserve) Text() string {
	return fmt.Sprintf("|%d|%d|%d|%d", r[CharacterHP], r[CharacterMP], r[PetHP], r[PetMP])
}

type Service struct {
	states activity.States
}

func NewService(states activity.States) *Service {
	return &Service{states: states}
}

func Price(amount int64) int64 {
	return (amount + pointsPerGold - 1) / pointsPerGold
}

func (s *Service) load(ctx context.Context, charID int64) (int, Reserve, error) {
	var reserve Reserve
	version, raw, err := s.states.Get(ctx, charID, activityKey)
	if err != nil {
		return 0, reserve, fmt.Errorf("load blood bag: %w", err)
	}
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &reserve); err != nil {
			return 0, reserve, fmt.Errorf("read blood bag: %w", err)
		}
	}
	return version, reserve, nil
}

func (s *Service) save(ctx context.Context, charID int64, version int, reserve Reserve) error {
	raw, err := json.Marshal(reserve)
	if err != nil {
		return fmt.Errorf("write blood bag: %w", err)
	}
	saved, err := s.states.Save(ctx, charID, activityKey, version, raw)
	if err != nil {
		return fmt.Errorf("save blood bag: %w", err)
	}
	if !saved {
		return ErrRetry
	}
	return nil
}

func (s *Service) Text(ctx context.Context, charID int64) string {
	_, reserve, err := s.load(ctx, charID)
	if err != nil {
		return empty
	}
	return reserve.Text()
}

func (s *Service) Check(ctx context.Context, charID int64, slot int, amount int64) error {
	_, reserve, err := s.load(ctx, charID)
	if err != nil {
		return err
	}
	return reserve.accepts(slot, amount)
}

func (r Reserve) accepts(slot int, amount int64) error {
	if slot < CharacterHP || slot > PetMP || amount < 1 || amount > Capacity-r[slot] {
		return ErrInvalidAmount
	}
	return nil
}

func (s *Service) Add(ctx context.Context, charID int64, slot int, amount int64) (Reserve, error) {
	version, reserve, err := s.load(ctx, charID)
	if err != nil {
		return reserve, err
	}
	if err := reserve.accepts(slot, amount); err != nil {
		return reserve, err
	}
	reserve[slot] += amount
	return reserve, s.save(ctx, charID, version, reserve)
}

func (s *Service) Take(ctx context.Context, charID int64, wanted Reserve) (taken, left Reserve, err error) {
	version, left, err := s.load(ctx, charID)
	if err != nil {
		return taken, left, err
	}
	total := int64(0)
	for slot := CharacterHP; slot <= PetMP; slot++ {
		taken[slot] = min(max(wanted[slot], 0), left[slot])
		left[slot] -= taken[slot]
		total += taken[slot]
	}
	if total == 0 {
		return taken, left, nil
	}
	if err := s.save(ctx, charID, version, left); err != nil {
		return Reserve{}, left, err
	}
	return taken, left, nil
}
