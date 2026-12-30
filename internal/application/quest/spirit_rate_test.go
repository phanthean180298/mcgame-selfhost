// A divine practice round handed in by hand pays twice the points while the doubling buff runs, and the plain
// points without it.
package quest

import (
	"context"
	"strconv"
	"testing"

	appitem "mcgame-server/internal/application/item"
	domainchar "mcgame-server/internal/domain/character"
	domainquest "mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestDoubleSpiritBuffCountsForARoundByHand(t *testing.T) {
	for rate, want := range map[int64]int{1: divineStep, 2: 2 * divineStep} {
		ctx := context.Background()
		manager := newLoopTestManager(t,
			[]models.QuestLoopTemplate{{ID: divineLoop, Num: 1, Refresh: 600}},
			[]models.QuestTemplate{{ID: 801, Type: 7, SubType: "7-" + strconv.Itoa(divineLoop)}})
		char := &domainchar.Character{ID: 1, Level: 100, Spirituality: "0"}
		items := appitem.NewService(newQuestTestItemRepo(), zap.NewNop())
		items.SetGameDataManager(manager)
		quests := newQuestTestQuestRepo()
		if err := quests.Save(ctx, domainquest.NewQuestProgress(1, 801, nil)); err != nil {
			t.Fatal(err)
		}
		loops := newFakeLoopRepo()
		loops.states[1] = map[int]*domainquest.LoopState{divineLoop: {CharacterID: 1, LoopID: divineLoop, Active: true, ActiveQuestID: 801}}
		svc := NewService(quests, zap.NewNop())
		svc.SetGameDataManager(manager)
		svc.SetCharacterRepository(&questTestCharacterRepo{char: char})
		svc.SetItemService(items)
		svc.SetLoopRepository(loops)
		svc.SetSpiritRates(fixedSpiritRate(rate))
		if _, _, err := svc.CompleteQuest(ctx, 1, 801); err != nil {
			t.Fatal(err)
		}
		if char.Spirituality != strconv.Itoa(want) {
			t.Fatalf("rate %d: points = %s, want %d", rate, char.Spirituality, want)
		}
	}
}
