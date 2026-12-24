// Open-sourced by BaoLT

// Explorer points and gold fill the bar of the next level; a full bar keeps what is left over.
package explorermedal

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type memory struct{ info string }

func (m *memory) ListCharacterFeatureStates(context.Context, int64) ([]*domainfeature.CharacterFeatureState, error) {
	return []*domainfeature.CharacterFeatureState{{
		FeatureKey: domainfeature.FeatureExplorerMedal, State: map[string]interface{}{"info": m.info},
	}}, nil
}

func (m *memory) UpsertCharacterFeatureState(_ context.Context, state *domainfeature.CharacterFeatureState) error {
	m.info = state.State["info"].(string)
	return nil
}

func TestBarFillsWithPointsAndGold(t *testing.T) {
	ctx := context.Background()
	raw := []json.RawMessage{json.RawMessage(`{"id":1,"cost":975}`), json.RawMessage(`{"id":2,"cost":1170}`)}
	data := gamedata.NewManager(nil, zap.NewNop())
	if err := data.GetCache().LoadTable(models.TableExplorerMedal, raw); err != nil {
		t.Fatal(err)
	}
	store := &memory{info: "0|400"}
	service := NewService(store, data)

	if _, err := service.LevelUp(ctx, 1); err != nil || store.info != "0|0|400" {
		t.Fatalf("too few points: %q %v", store.info, err)
	}
	if _, err := service.LevelUp(ctx, 1); !errors.Is(err, ErrInsufficientScore) {
		t.Fatalf("no points: %v", err)
	}
	if _, err := service.AddProgress(ctx, 1, 500); err != nil || store.info != "0|0|900" {
		t.Fatalf("gold: %q %v", store.info, err)
	}
	if _, err := service.AddProgress(ctx, 1, 500); err != nil || store.info != "1|0|425" {
		t.Fatalf("level with rest: %q %v", store.info, err)
	}
	if err := service.AddScore(ctx, 1, 2000); err != nil {
		t.Fatal(err)
	}
	if result, err := service.LevelUp(ctx, 1); err != nil || result.Level != 2 || store.info != "2|1255|0" {
		t.Fatalf("points: %q %v", store.info, err)
	}
	if _, err := service.AddProgress(ctx, 1, 50); !errors.Is(err, ErrAtMaxLevel) {
		t.Fatalf("top: %v", err)
	}
}
