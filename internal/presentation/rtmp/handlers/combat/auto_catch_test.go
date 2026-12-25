package combat

import (
	"context"
	"testing"
	"time"

	appquest "mcgame-server/internal/application/quest"
	domainquest "mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type wishRepo struct {
	domainquest.Repository
	progress *domainquest.QuestProgress
}

func (r *wishRepo) FindByCharacterAndQuest(context.Context, int64, int) (*domainquest.QuestProgress, error) {
	return r.progress, nil
}

func TestOnlyWantedCreatures(t *testing.T) {
	progress := &domainquest.QuestProgress{CharacterID: 1, QuestID: 5, Status: domainquest.QuestStatusActive, StartedAt: time.Now(),
		Objectives: []domainquest.Objective{{Type: domainquest.ObjectiveSubmitPet, Target: 12, Required: 1, Quality: 1}}}
	quests := appquest.NewService(&wishRepo{progress: progress}, zap.NewNop())
	h := &Handler{questService: quests}
	other, wanted := &models.MapCreatureTemplate{Cid: 11}, &models.MapCreatureTemplate{Cid: 12}
	pick := func(players int, normal ...*models.MapCreatureTemplate) []*models.MapCreatureTemplate {
		return h.onlyWantedCreatures(context.Background(), 1, players, normal, []*models.MapCreatureTemplate{other, other})
	}

	if got := pick(1, other, wanted); len(got) != 2 || got[0] != other {
		t.Fatal("nothing changes before the automatic player hunts")
	}
	quests.StartAutoCatch(context.Background(), 1, 5)
	if got := pick(1, other, wanted); len(got) != 1 || got[0] != wanted {
		t.Fatalf("one wanted creature is enough, got %d", len(got))
	}
	if got := pick(1, other); len(got) != 2 {
		t.Fatal("the creature does not live here")
	}
	if got := pick(2, other, wanted); len(got) != 2 {
		t.Fatal("a team meets what it always meets")
	}
	quests.StopAutoCatch(1)
	if got := pick(1, other, wanted); len(got) != 2 {
		t.Fatal("the hunt is over")
	}
}
