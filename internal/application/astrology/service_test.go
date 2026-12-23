// The noon cycle, the free and paid picks, the ordered formula match and paid peeking.
package astrology

import (
	"context"
	"errors"
	"slices"
	"testing"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	domainfeature "mcgame-server/internal/domain/statfeature"
)

type stateRepo struct {
	domainfeature.Repository
	state map[string]interface{}
}

func (r *stateRepo) ListCharacterFeatureStates(context.Context, int64) ([]*domainfeature.CharacterFeatureState, error) {
	if r.state == nil {
		return nil, nil
	}
	return []*domainfeature.CharacterFeatureState{{FeatureKey: domainfeature.FeatureMagicArray, State: r.state}}, nil
}

func (r *stateRepo) UpsertCharacterFeatureState(_ context.Context, state *domainfeature.CharacterFeatureState) error {
	r.state = state.State
	return nil
}

type charRepo struct {
	domainchar.Repository
	char *domainchar.Character
}

func (r *charRepo) FindByID(context.Context, int64) (*domainchar.Character, error) {
	copied := *r.char
	return &copied, nil
}

func (r *charRepo) Update(_ context.Context, char *domainchar.Character) error {
	r.char = char
	return nil
}

func newPanel(gold int64) (*Service, *stateRepo, *charRepo) {
	states, chars := &stateRepo{}, &charRepo{char: &domainchar.Character{Level: 80, Gold: gold}}
	service := NewService(states, chars, nil)
	service.now = func() time.Time { return time.Date(2026, 12, 23, 13, 0, 0, 0, time.UTC) }
	return service, states, chars
}

func pick(t *testing.T, s *Service, states *stateRepo, sid int) *Result {
	t.Helper()
	states.state["starsToPick"] = fromInts([]int{sid, 1, 2})
	result, err := s.PickStar(context.Background(), 1, sid)
	if err != nil {
		t.Fatal(err)
	}
	return result
}

func TestFormulaMatchesInOrder(t *testing.T) {
	s, states, chars := newPanel(0)
	if _, err := s.Open(context.Background(), 1); err != nil {
		t.Fatal(err)
	}
	var formulas []interface{}
	for _, formula := range [][]int{{5, 6}, {6, 5}, {7, 7, 7}, {8, 8, 8}, {9, 9, 9, 9}, {4, 4, 4, 4}} {
		formulas = append(formulas, fromInts(formula))
	}
	states.state["formulas"] = formulas
	pick(t, s, states, 3)
	pick(t, s, states, 5)
	result := pick(t, s, states, 6)
	if result.Award == nil || result.Award.Fid != 0 || result.Points != NpPntPerPick+900 {
		t.Fatalf("first formula %+v", result)
	}
	if !slices.Equal(result.State.StarsCollected, []int{3}) || result.State.ShownFormula(0) == nil {
		t.Fatalf("after formula %+v", result.State)
	}
	pick(t, s, states, 5)
	if result = pick(t, s, states, 6); result.Points != NpPntPerPick+90 {
		t.Fatalf("second time %d", result.Points)
	}
	if want := 5*NpPntPerPick + 990; chars.char.NpPoint != want {
		t.Fatalf("points %d want %d", chars.char.NpPoint, want)
	}
}

func TestPaidPicksAndRefreshes(t *testing.T) {
	s, states, chars := newPanel(16)
	ctx := context.Background()
	for range MaxRefreshTimes {
		if _, err := s.RefreshStars(ctx, 1); err != nil {
			t.Fatal(err)
		}
	}
	for range MaxPickTimes {
		pick(t, s, states, 3)
	}
	if chars.char.Gold != 16 {
		t.Fatal("free steps cost gold")
	}
	pick(t, s, states, 3)
	pick(t, s, states, 3)
	if _, err := s.RefreshStars(ctx, 1); err != nil || chars.char.Gold != 0 {
		t.Fatalf("gold %d err %v", chars.char.Gold, err)
	}
	if _, err := s.RefreshStars(ctx, 1); !errors.Is(err, ErrNotEnoughGold) {
		t.Fatalf("unpaid refresh: %v", err)
	}
	s.now = func() time.Time { return time.Date(2026, 12, 24, 12, 0, 0, 0, time.UTC) }
	state, err := s.Open(ctx, 1)
	if err != nil || state.FreePicks() != MaxPickTimes || state.BuyPickCount != 0 || len(state.StarsCollected) != 0 {
		t.Fatalf("new cycle %+v %v", state, err)
	}
}

func TestPickNeedsALitStar(t *testing.T) {
	s, states, _ := newPanel(0)
	if _, err := s.Open(context.Background(), 1); err != nil {
		t.Fatal(err)
	}
	states.state["starsToPick"] = fromInts([]int{1, 2, 3})
	if _, err := s.PickStar(context.Background(), 1, 9); !errors.Is(err, ErrInvalidPickIndex) {
		t.Fatalf("unlit star: %v", err)
	}
}

func TestLookFormulaIsPaidOnce(t *testing.T) {
	s, _, chars := newPanel(400)
	result, err := s.LookFormula(context.Background(), 1, 4)
	if err != nil || len(result.Formula) != 4 || chars.char.Gold != 20 {
		t.Fatalf("look %+v gold %d err %v", result, chars.char.Gold, err)
	}
	if _, err := s.LookFormula(context.Background(), 1, 4); !errors.Is(err, ErrFormulaShown) {
		t.Fatalf("second look: %v", err)
	}
}
