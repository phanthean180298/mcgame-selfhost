package dress

import (
	"context"
	"errors"
	"testing"

	domainbuff "mcgame-server/internal/domain/buff"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"

	"github.com/google/uuid"
)

type stubBuffs struct {
	active []*domainbuff.Buff
	err    error
}

func (b stubBuffs) ListActive(context.Context, int64) ([]*domainbuff.Buff, error) {
	return b.active, b.err
}

func TestTheVesselBuffAddsTenPoints(t *testing.T) {
	templates := map[int]*models.DecoHoleTemplate{
		1: {ID: 1, CostNum: 1, Rate: 90, NextID: 2, Level: 1},
		2: {ID: 2, Level: 2},
	}
	raised := func(buffs activeBuffs) int {
		won := 0
		for seed := range int64(200) {
			char := domainchar.NewCharacter(uuid.New(), "tester", 1, 0)
			char.DecoSilver = 1
			svc, _ := newDecoHoleSvc(char, templates, nil, seed)
			if buffs != nil {
				svc.SetBuffs(buffs)
			}
			result, err := svc.AddDecoHoleLevel(context.Background(), char.ID, 1)
			if err != nil {
				t.Fatal(err)
			}
			if result.State.Positions[1].Hid == 2 {
				won++
			}
		}
		return won
	}
	if won := raised(stubBuffs{active: []*domainbuff.Buff{{BuffID: vesselLuckBuff}}}); won != 200 {
		t.Fatalf("90%% and the buff: %d of 200", won)
	}
	for name, buffs := range map[string]activeBuffs{
		"none":       nil,
		"another":    stubBuffs{active: []*domainbuff.Buff{{BuffID: 3263}}},
		"unreadable": stubBuffs{err: errors.New("down")},
	} {
		if won := raised(buffs); won == 200 || won < 150 {
			t.Errorf("%s: %d of 200", name, won)
		}
	}
}
