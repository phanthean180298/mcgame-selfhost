package mount

import (
	"context"
	"testing"

	domainfeature "mcgame-server/internal/domain/statfeature"
)

type storedMount struct {
	domainfeature.Repository
	state map[string]any
}

func (r storedMount) ListCharacterFeatureStates(context.Context, int64) ([]*domainfeature.CharacterFeatureState, error) {
	return []*domainfeature.CharacterFeatureState{{FeatureKey: featureKeyMount, State: r.state}}, nil
}

func TestLoadState_AStoredLevelCountsForItsExp(t *testing.T) {
	for name, c := range map[string]struct {
		state         map[string]any
		wantExp, want int
	}{
		"level without exp":   {map[string]any{"lv": 19, "upLv": 5}, 74540, 19},
		"exp above the level": {map[string]any{"lv": 19, "exp": 80000, "upLv": 5}, 80000, 19},
		"new mount":           {map[string]any{"lv": 0, "exp": 50, "upLv": 5}, 50, 0},
	} {
		svc := newTestService(t)
		svc.featureRepo = storedMount{state: c.state}
		state, err := svc.loadState(context.Background(), 1)
		if err != nil {
			t.Fatalf("%s: %v", name, err)
		}
		if level := svc.computeLevel(state.Exp+1, state.UpLv); state.Exp != c.wantExp || level != c.want {
			t.Errorf("%s: exp %d and level %d, want %d and %d", name, state.Exp, level, c.wantExp, c.want)
		}
	}
}
