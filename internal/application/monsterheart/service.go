// Open-sourced by BaoLT

// Monster Heart application service: panel state load, slot placement, and slot removal.
package monsterheart

import (
	"context"
	"errors"
	"fmt"
	"math/rand"
	"sync"

	domainfeature "mcgame-server/internal/domain/statfeature"

	"go.uber.org/zap"
)

var (
	ErrInvalidBox      = errors.New("invalid box index")
	ErrInvalidHole     = errors.New("invalid hole index")
	ErrItemNotInBag    = errors.New("item not in monster-heart bag")
	ErrSlotAlreadyFull = errors.New("target hole already occupied")
	ErrSlotEmpty       = errors.New("target hole already empty")
)

type Service struct {
	repo       domainfeature.Repository
	logger     *zap.Logger
	catalog    Catalog
	characters Characters
	roll       func(sides int) int
	mu         sync.Mutex
}

func NewService(repo domainfeature.Repository, logger *zap.Logger) *Service {
	return &Service{repo: repo, logger: logger, roll: rand.Intn}
}

func (s *Service) SetForge(catalog Catalog, characters Characters) {
	s.catalog, s.characters = catalog, characters
}

func (s *Service) Load(ctx context.Context, charID int64) (*State, error) {
	if s == nil || s.repo == nil {
		return NewState(), nil
	}
	states, err := s.repo.ListCharacterFeatureStates(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("monsterheart: load feature state: %w", err)
	}
	for _, st := range states {
		if st == nil || st.FeatureKey != domainfeature.FeatureMonsterHeart {
			continue
		}
		return DecodeState(st.State), nil
	}
	return NewState(), nil
}

func (s *Service) saveState(ctx context.Context, charID int64, state *State) error {
	if s == nil || s.repo == nil {
		return nil
	}
	encoded := state.Encode()
	return s.repo.UpsertCharacterFeatureState(ctx, &domainfeature.CharacterFeatureState{
		CharacterID: charID,
		FeatureKey:  domainfeature.FeatureMonsterHeart,
		State:       encoded,
	})
}

func (s *Service) SetSlot(ctx context.Context, charID int64, heartID, holePos, box int) (*State, error) {
	if !IsValidBox(box) {
		return nil, ErrInvalidBox
	}
	if !IsValidHole(holePos) {
		return nil, ErrInvalidHole
	}
	kind, err := s.kindOf(heartID)
	if err != nil {
		return nil, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	state, err := s.Load(ctx, charID)
	if err != nil {
		return nil, err
	}
	if state.Bag[bagNames[kind]][heartID].N < 1 {
		return nil, ErrItemNotInBag
	}
	switch held := state.HadActHole[box][holePos]; {
	case held == ClosedHole:
		return nil, ErrHoleClosed
	case held != EmptySlot:
		return nil, ErrSlotAlreadyFull
	}
	if hole := s.catalog.GetHeartHole(box*10 + holePos); hole != nil && hole.Type > 0 && int(hole.Type) != kind {
		return nil, ErrWrongKind
	}
	state.add(kind, heartID, -1)
	state.PlaceInHole(box, holePos, heartID)
	state.refreshCombos(s.catalog, box)
	if err := s.saveState(ctx, charID, state); err != nil {
		return nil, fmt.Errorf("monsterheart: save after set: %w", err)
	}
	return state, nil
}

func (s *Service) RemoveSlot(ctx context.Context, charID int64, holePos, box int) (*State, error) {
	if !IsValidBox(box) {
		return nil, ErrInvalidBox
	}
	if !IsValidHole(holePos) {
		return nil, ErrInvalidHole
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	state, err := s.Load(ctx, charID)
	if err != nil {
		return nil, err
	}
	held := state.HadActHole[box][holePos]
	if held <= 0 {
		return nil, ErrSlotEmpty
	}
	kind, err := s.kindOf(held)
	if err != nil {
		return nil, err
	}
	state.ClearHole(box, holePos)
	state.add(kind, held, 1)
	state.refreshCombos(s.catalog, box)
	if err := s.saveState(ctx, charID, state); err != nil {
		return nil, fmt.Errorf("monsterheart: save after remove: %w", err)
	}
	return state, nil
}
