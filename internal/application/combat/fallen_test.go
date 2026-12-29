// A fallen character starts no battle, against creatures or players, and a pet without health joins with full health.
package combat

import (
	"context"
	"errors"
	"testing"

	domaincharacter "mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap/zaptest"
)

func TestFallenCharacterStartsNoBattle(t *testing.T) {
	fallen := &domaincharacter.Character{ID: 1, Name: "tester", Level: 10, CurrentHP: 0}
	service := NewService(newTestBattleRepo(), nil, nil, &testCharacterRepo{character: fallen}, nil, nil, zaptest.NewLogger(t))
	ctx := context.Background()
	starts := map[string]func() error{
		"creatures": func() error {
			_, err := service.StartPVEBattleWithRoster(ctx, []int64{1}, 1, 0, []NPCTemplateData{{ID: 5, Level: 1}}, true)
			return err
		},
		"player": func() error { _, err := service.StartPVPBattle(ctx, 1, 2, 1, 0); return err },
		"teams":  func() error { _, err := service.StartTeamPVPBattle(ctx, []int64{1}, []int64{2}, 0, 0); return err },
	}
	for name, start := range starts {
		t.Run(name, func(t *testing.T) {
			if err := start(); !errors.Is(err, pkgerrors.ErrCharacterFallen) {
				t.Fatalf("error = %v, want ErrCharacterFallen", err)
			}
		})
	}
}

func TestPetVitalsAtStart(t *testing.T) {
	cases := map[string]struct{ hp, mp, wantHP, wantMP int }{
		"no health left": {hp: 0, mp: 3, wantHP: 100, wantMP: 50},
		"wounded":        {hp: 9, mp: 3, wantHP: 9, wantMP: 3},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			hp, mp := petVitalsAtStart(&domainpet.Pet{MaxHP: 100, MaxMP: 50, CurrentHP: tc.hp, CurrentMP: tc.mp})
			if hp != tc.wantHP || mp != tc.wantMP {
				t.Fatalf("got %d hp, %d mp", hp, mp)
			}
		})
	}
}
