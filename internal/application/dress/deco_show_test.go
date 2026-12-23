// Open-sourced by BaoLT

// Buying, wearing and looking at decoration shapes, and the stats they give.
package dress

import (
	"context"
	"errors"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata/models"

	"github.com/google/uuid"
)

type keptDecoState struct {
	state *domainfeature.CharacterFeatureState
}

func (k *keptDecoState) ListCharacterFeatureStates(context.Context, int64) ([]*domainfeature.CharacterFeatureState, error) {
	return []*domainfeature.CharacterFeatureState{k.state}, nil
}

func (k *keptDecoState) UpsertCharacterFeatureState(_ context.Context, state *domainfeature.CharacterFeatureState) error {
	k.state = state
	return nil
}

func TestDecoShapes(t *testing.T) {
	ctx := context.Background()
	char := domainchar.NewCharacter(uuid.New(), "tester", 1, 0)
	char.ID, char.Gold = 7, 500
	service, _ := newDecoHoleSvc(char, map[int]*models.DecoHoleTemplate{1: {ID: 1, Level: 30, PropType1: 1, PropNum1: 100}}, nil, 0)
	service.featureRepo = &keptDecoState{}
	service.gameDataMgr.(*stubDecoHoleGameData).shows = map[int]*models.DecoShowTemplate{
		5: {ID: 5, Position: 1, ActiveGold: 388, PropType1: 1, PropNum1: 500},
		6: {ID: 6, Position: 1},
		9: {ID: 9, Position: 1, ActiveGold: 388},
	}

	refused := func(want, err error) {
		t.Helper()
		if !errors.Is(err, want) {
			t.Fatalf("error = %v, want %v", err, want)
		}
	}
	_, err := service.WearShow(ctx, 7, 5, 1, true)
	refused(ErrDecoShowNotOwned, err)
	_, _, err = service.ActivateShow(ctx, 7, 6, 1)
	refused(ErrDecoShowNotSold, err)
	_, _, err = service.ActivateShow(ctx, 7, 5, 2)
	refused(ErrDecoShowUnknown, err)

	state, gold, err := service.ActivateShow(ctx, 7, 5, 1)
	if err != nil || gold != 112 || state.Positions[1].ActiveFlag != "{r:{},s:{5:1}}" {
		t.Fatalf("buy: %v %d %+v", err, gold, state)
	}
	_, _, err = service.ActivateShow(ctx, 7, 5, 1)
	refused(ErrDecoShowOwned, err)
	_, _, err = service.ActivateShow(ctx, 7, 9, 1)
	refused(ErrDecoShowNoGold, err)

	if state, err = service.WearShow(ctx, 7, 5, 1, true); err != nil || state.Positions[1].Did != 5 || state.Positions[1].IsShow != 1 {
		t.Fatalf("wear: %v %+v", err, state)
	}
	if state, err = service.SetShowLook(ctx, 7, 1, 2); err != nil || state.Positions[1].ShowLvl != 2 {
		t.Fatalf("look: %v", err)
	}
	_, err = service.SetShowLook(ctx, 7, 1, 3)
	refused(ErrDecoShowLook, err)
	if hp := service.AggregateCharacterStatBonuses(ctx, 7).Flat[domainchar.NormalizeCharacterPropType(1)]; hp != 600 {
		t.Fatalf("hp = %v, want vessel 100 and shape 500", hp)
	}
	if state, err = service.WearShow(ctx, 7, 5, 1, false); err != nil || state.Positions[1].Did != 0 {
		t.Fatalf("take off: %v", err)
	}
}

func TestOwnedShapesReadsBothSpellings(t *testing.T) {
	for _, flag := range []string{"{r:{2:1},s:{5:1,7:1}}", `{"r":{"2":1},"s":{"5":1,"7":"1"}}`} {
		if owned := ownedShapes(flag); len(owned) != 2 || owned["5"] != "1" {
			t.Fatalf("%s: %v", flag, owned)
		}
		if grown := ownedShapes(withShape(flag, 8)); len(grown) != 3 {
			t.Fatalf("%s: %v", flag, grown)
		}
	}
}
