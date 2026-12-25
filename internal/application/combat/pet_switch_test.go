// A pet called in the middle of a fight follows the same level rules as a pet called outside of it.
package combat

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"testing"

	apppet "mcgame-server/internal/application/pet"
	domaincharacter "mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap/zaptest"
)

func TestPetCalledInAFightFollowsTheLevelRules(t *testing.T) {
	const ownerLevel, template = 40, 501
	for _, tc := range []struct {
		name            string
		petLevel, useLv int
		want            error
	}{
		{"five levels ahead", 45, 1, nil},
		{"six levels ahead", 46, 1, apppet.ErrPetTooStrong},
		{"owner has the level the creature asks for", 10, 40, nil},
		{"owner is below the level the creature asks for", 10, 41, apppet.ErrPetTooStrong},
	} {
		t.Run(tc.name, func(t *testing.T) {
			logger := zaptest.NewLogger(t)
			pets := &testPetRepo{pets: map[int64]*domainpet.Pet{
				7: {ID: 7, CharacterID: 1, TemplateID: template, Level: tc.petLevel, Life: 100, CurrentHP: 60, MaxHP: 60, Property: map[string]interface{}{}},
			}}
			chars := &testCharacterRepo{character: &domaincharacter.Character{ID: 1, Level: ownerLevel}}
			data := gamedata.NewManager(nil, logger)
			row := json.RawMessage(fmt.Sprintf(`{"id":%d,"use_lv":%d}`, template, tc.useLv))
			if err := data.GetCache().LoadTable(models.TableCreature, []json.RawMessage{row}); err != nil {
				t.Fatal(err)
			}
			petService := apppet.NewService(pets, logger)
			petService.SetCharacterRepository(chars)
			petService.SetGameDataManager(data)
			service := NewService(newTestBattleRepo(), &testBattleLogRepo{}, nil, chars, nil, pets, logger)
			service.SetPetService(petService)

			participant, err := service.ResolveBattlePetSelection(context.Background(), 1, 7, 16)
			if !errors.Is(err, tc.want) || (participant == nil) != (tc.want != nil) {
				t.Fatalf("participant = %v, error = %v, want %v", participant, err, tc.want)
			}
		})
	}
}
