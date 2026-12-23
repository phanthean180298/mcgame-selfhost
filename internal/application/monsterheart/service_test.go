package monsterheart

import (
	"context"
	"errors"
	"testing"

	domainfeature "mcgame-server/internal/domain/statfeature"

	"go.uber.org/zap"
)

type memoryRepo struct {
	domainfeature.Repository
	state *domainfeature.CharacterFeatureState
}

func (m *memoryRepo) ListCharacterFeatureStates(context.Context, int64) ([]*domainfeature.CharacterFeatureState, error) {
	return []*domainfeature.CharacterFeatureState{m.state}, nil
}

func (m *memoryRepo) UpsertCharacterFeatureState(_ context.Context, state *domainfeature.CharacterFeatureState) error {
	m.state = state
	return nil
}

func TestSetSlot_OneHeartFillsOneHole(t *testing.T) {
	state := NewState()
	state.Bag["ren"][951] = BagEntry{ItemID: 951, N: 1}
	repo := &memoryRepo{state: &domainfeature.CharacterFeatureState{
		FeatureKey: domainfeature.FeatureMonsterHeart, State: state.Encode(),
	}}
	service := NewService(repo, zap.NewNop())
	if _, err := service.SetSlot(context.Background(), 1, 951, 1, 1); err != nil {
		t.Fatal(err)
	}
	if _, err := service.SetSlot(context.Background(), 1, 951, 2, 3); !errors.Is(err, ErrItemNotInBag) {
		t.Fatalf("the same heart in a second hole: %v", err)
	}
	if _, err := service.RemoveSlot(context.Background(), 1, 1, 1); err != nil {
		t.Fatal(err)
	}
	if _, err := service.SetSlot(context.Background(), 1, 951, 2, 3); err != nil {
		t.Fatalf("after taking it out: %v", err)
	}
}
