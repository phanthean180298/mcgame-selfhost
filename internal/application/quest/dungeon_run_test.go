// A second walk through a dungeon on the same day finds its quests open again, and a walk that passes midnight
// keeps what was done before it.
package quest

import (
	"context"
	"slices"
	"testing"
	"time"

	"mcgame-server/internal/application/dungeon"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/gamedata/predef"

	"go.uber.org/zap"
)

type fakeWalks map[int]time.Time

func (f fakeWalks) Walks(context.Context, int64, time.Duration) (map[int]time.Time, error) {
	return f, nil
}

func TestDungeonQuestsCountFromTheStartOfTheWalk(t *testing.T) {
	plan := dungeon.Plans()[0]
	first := plan.Quests[0]
	manager := newLoopTestManager(t, nil, []models.QuestTemplate{
		{ID: int64(first), Type: float64(predef.QuestTypeDaily)}, {ID: 9001, Type: float64(predef.QuestTypeDaily)},
	})
	now := time.Now()
	yesterday := startOfToday().Add(-time.Minute)
	for _, each := range []struct {
		name             string
		doneAt           time.Time
		walks            fakeWalks
		dungeonDone, any bool
	}{
		{"new walk after a finished one", now.Add(-time.Second), fakeWalks{plan.Group: now}, false, true},
		{"walk that passed midnight", yesterday, fakeWalks{plan.Group: yesterday.Add(-time.Minute)}, true, false},
		{"no walk, done yesterday", yesterday, fakeWalks{}, false, false},
	} {
		repo := newFakeDatedQuestRepo()
		repo.dates[first], repo.dates[9001] = each.doneAt, each.doneAt
		service := NewService(repo, zap.NewNop())
		service.SetGameDataManager(manager)
		service.SetDungeonRuns(each.walks)
		done, err := service.GetCompletedQuestIDs(context.Background(), 1)
		if err != nil {
			t.Fatal(err)
		}
		if slices.Contains(done, first) != each.dungeonDone || slices.Contains(done, 9001) != (each.any && !each.doneAt.Before(startOfToday())) {
			t.Errorf("%s: done = %v", each.name, done)
		}
	}
}
