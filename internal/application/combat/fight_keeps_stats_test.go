// A fight reads the numbers of a character and leaves the stored character as it was: the character in the cache is
// shared, so bonuses added to it would grow with every fight and be saved.
package combat

import (
	"context"
	"testing"

	domaincharacter "mcgame-server/internal/domain/character"

	"go.uber.org/zap/zaptest"
)

type fixedGear struct{}

func (fixedGear) AggregateEquipmentStats(context.Context, int64) domaincharacter.EquipmentStatBonuses {
	bonuses := domaincharacter.NewEquipmentStatBonuses()
	bonuses.AddFlat(domaincharacter.PropStrength, 40)
	bonuses.AddFloat(domaincharacter.PropFinalPhysBonus, 10)
	bonuses.AddFloat(domaincharacter.PropFinalPhysReduce, 10)
	return bonuses
}

func (fixedGear) GetBattleEquipmentInfo(context.Context, int64, int) (int64, int) { return 0, 0 }

func TestFightsDoNotAddGearToTheStoredCharacter(t *testing.T) {
	stored := &domaincharacter.Character{ID: 1, Name: "tester", Level: 160, Strength: 167}
	service := NewService(newTestBattleRepo(), nil, nil, &testCharacterRepo{character: stored}, nil, nil, zaptest.NewLogger(t))
	service.equipStatsProvider = fixedGear{}
	for fight := 1; fight <= 3; fight++ {
		player, err := service.buildPlayerParticipant(context.Background(), 1, 0)
		if err != nil {
			t.Fatalf("buildPlayerParticipant() error = %v", err)
		}
		if player.EnhPhyHurt != 10 || player.PraDef != 10 {
			t.Fatalf("fight %d: more damage %v, less damage %v, want 10 and 10", fight, player.EnhPhyHurt, player.PraDef)
		}
	}
	if stored.Strength != 167 || stored.FinalEnhPhyHurt != 0 {
		t.Fatalf("the stored character changed: strength %d, more damage %v", stored.Strength, stored.FinalEnhPhyHurt)
	}
}
