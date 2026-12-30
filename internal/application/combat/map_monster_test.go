package combat

import (
	"context"
	"testing"

	domaincharacter "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap/zaptest"
)

func TestMapMonsterKeepsTheLevelOfTheMap(t *testing.T) {
	creature := wildCreature(0, 9, 2300)
	row := &models.MapCreatureTemplate{Level: 117, ExpMulti: 1}
	want := MapMonster(creature, row, nil)
	if want.Level != 117 {
		t.Fatalf("level %d, want 117", want.Level)
	}
	for _, playerLevel := range []int{1, 50, 111, 117, 160} {
		if got := NormalizeEncounterTemplateForPlayer(want, playerLevel); got != want {
			t.Errorf("a player of level %d changes the monster to %+v", playerLevel, got)
		}
		characters := &testCharacterRepo{character: &domaincharacter.Character{ID: 1, Name: "tester", Level: playerLevel, MaxHP: 100, CurrentHP: 100}}
		service := NewService(newTestBattleRepo(), nil, nil, characters, nil, &testPetRepo{}, zaptest.NewLogger(t))
		battle, err := service.StartPVEBattleWithRoster(context.Background(), []int64{1}, 20, 0, []NPCTemplateData{want}, true)
		if err != nil {
			t.Fatal(err)
		}
		for _, enemy := range battle.GetAliveParticipants(combat.SideEnemy) {
			if enemy.Level != want.Level || enemy.MaxHP != want.Life || enemy.Attack != want.Attack || enemy.Defense != want.Defense {
				t.Errorf("a player of level %d fights level %d with %d HP, want %d and %d", playerLevel, enemy.Level, enemy.MaxHP, want.Level, want.Life)
			}
		}
	}
}

func TestMapMonsterPaysTheExperienceOfTheMap(t *testing.T) {
	creature := wildCreature(0, 9, 2300)
	row := &models.MapCreatureTemplate{Level: 38, Exp: -1, ExpMulti: 1}
	pay := func(place *models.MapTemplate) int64 {
		service := NewService(newTestBattleRepo(), nil, nil, nil, nil, &testPetRepo{}, zaptest.NewLogger(t))
		exp, _ := service.VictoryPay(38, []NPCTemplateData{MapMonster(creature, row, place)})
		return exp
	}
	for multiplier, want := range map[float64]int64{0: 380, 1: 380, 2: 760, 2.5: 950} {
		if got := pay(&models.MapTemplate{ExpMulti: multiplier}); got != want {
			t.Errorf("a map of %v pays %d, want %d", multiplier, got, want)
		}
	}
}

func TestMapMonsterWithoutALevel(t *testing.T) {
	place := &models.MapTemplate{Level: 30}
	for name, c := range map[string]struct {
		row, own float64
		place    *models.MapTemplate
		want     int
	}{
		"row first":       {row: 75, own: 60, place: place, want: 75},
		"then creature":   {row: -1, own: 60, place: place, want: 60},
		"then map":        {row: -1, own: 0, place: place, want: 30},
		"nothing written": {row: -1, own: 0, want: levelWithoutData},
	} {
		creature := wildCreature(0, 9, 2300)
		creature.UseLv = c.own
		row := &models.MapCreatureTemplate{Level: c.row}
		if got := MapMonster(creature, row, c.place).Level; got != c.want {
			t.Errorf("%s: level %d, want %d", name, got, c.want)
		}
	}
}
