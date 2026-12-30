package combat

import (
	"context"
	"encoding/json"
	"testing"
	"time"

	apppet "mcgame-server/internal/application/pet"
	appquest "mcgame-server/internal/application/quest"
	domaincharacter "mcgame-server/internal/domain/character"
	domaincombat "mcgame-server/internal/domain/combat"
	domainquest "mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type oneQuestRepo struct {
	domainquest.Repository
	progress *domainquest.QuestProgress
}

func (r *oneQuestRepo) FindByCharacterAndQuest(_ context.Context, characterID int64, questID int) (*domainquest.QuestProgress, error) {
	if r.progress.CharacterID != characterID || r.progress.QuestID != questID {
		return nil, pkgerrors.ErrNotFound
	}
	return r.progress, nil
}

func (r *oneQuestRepo) Update(context.Context, *domainquest.QuestProgress) error { return nil }

func TestCatchForQuestNeverFailsWhileTheQuestWantsIt(t *testing.T) {
	const charID, questID, hard, never = 42, 900, 700, 701
	logger := zap.NewNop()
	manager := gamedata.NewManager(nil, logger)
	rows := make([]json.RawMessage, 0, 2)
	for _, creature := range []models.CreatureTemplate{{ID: hard, Name: "Ốc Vệ Sĩ", Catchable: 9}, {ID: never, Name: "Trùm"}} {
		row, err := json.Marshal(creature)
		if err != nil {
			t.Fatal(err)
		}
		rows = append(rows, row)
	}
	if err := manager.GetCache().LoadTable(models.TableCreature, rows); err != nil {
		t.Fatal(err)
	}
	chars := &testCharacterRepo{character: &domaincharacter.Character{ID: charID, Level: 10, PetMaxNum: 5}}
	petRepo := &testPetRepo{}
	pets := apppet.NewService(petRepo, logger)
	pets.SetGameDataManager(manager)
	pets.SetCharacterRepository(chars)
	progress := &domainquest.QuestProgress{ID: 1, CharacterID: charID, QuestID: questID, Status: domainquest.QuestStatusActive, StartedAt: time.Now(),
		Objectives: []domainquest.Objective{{Type: domainquest.ObjectiveSubmitPet, Target: hard, Required: 1, Quality: 1}}}
	quests := appquest.NewService(&oneQuestRepo{progress: progress}, logger)
	quests.SetGameDataManager(manager)
	quests.SetPetService(pets)
	service := NewService(newTestBattleRepo(), &testBattleLogRepo{}, nil, chars, nil, petRepo, logger)
	service.SetGameDataManager(manager)
	service.SetPetService(pets)
	service.SetQuestService(quests)
	try := func(creature int64) domaincombat.CatchResult {
		return newCombatCatchHandler(service).AttemptCatch("42", creature, 90, 100, 100, domaincombat.CatchHelp{})
	}

	if got := try(hard); got.Success || got.Rate != 0 {
		t.Fatalf("without the automatic player nothing changes, got %+v", got)
	}
	if quests.StartAutoCatch(context.Background(), charID, questID+1) {
		t.Fatal("a quest nobody took must not count")
	}
	if !quests.StartAutoCatch(context.Background(), charID, questID) {
		t.Fatal("the quest wants a pet")
	}
	if got := try(never); got.Success {
		t.Fatal("another creature, and one of difficulty 0, stays free")
	}
	if got := try(hard); !got.Success || got.Rate != sureCatchRate() {
		t.Fatalf("the wanted creature always comes along, got %+v", got)
	}
	if got := try(hard); got.Success {
		t.Fatal("the quest has its pet, so the next one is not certain any more")
	}
	if _, ok := quests.AutoCatchWish(context.Background(), charID); ok {
		t.Fatal("nothing is missing any more")
	}
}
