// Thu Hồi Vật Tư: one chest for silver, "lm" times a day, and closed when the count cannot be read.
package quest

import (
	"context"
	"errors"
	"testing"
	"time"

	appitem "mcgame-server/internal/application/item"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/grant"
	domainitem "mcgame-server/internal/domain/item"
	domainquest "mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/gamedata/predef"

	"go.uber.org/zap"
)

const supplyChest = 1385

type chestSpender struct {
	item   *domainitem.Item
	silver int64
}

func (c *chestSpender) Spend(ctx context.Context, spend grant.Spend, store grant.SpendStore) (*grant.Taken, error) {
	taken := grant.Taken{Item: c.item}
	if err := store(ctx, taken); err != nil {
		return nil, err
	}
	c.item.StackCount -= spend.ItemCount
	c.silver += spend.EarnMoney
	taken.Left = c.item
	return &taken, nil
}

type brokenCounts struct{ *fakeDailyCounts }

func (brokenCounts) List(context.Context, int64, time.Time) (map[string]int, error) {
	return nil, errors.New("db")
}

func newChestService(t *testing.T, chests int) (*Service, *chestSpender, *fakeDailyCounts, *fakeDatedQuestRepo) {
	t.Helper()
	ctx, logger := context.Background(), zap.NewNop()
	manager := gamedata.NewManager(nil, logger)
	load(t, manager, models.TableQuest, mustQuestJSON(t, models.QuestTemplate{ID: supplyChestQuest, Type: predef.QuestTypeDaily, MoneyType: 2, MoneyNum: 100000, Lm: 5}))
	items := newQuestTestItemRepo()
	chest := &domainitem.Item{CharacterID: 1, TemplateID: supplyChest, ItemType: domainitem.ItemTypeConsumable, SlotType: domainitem.SlotTypeBag, StackCount: chests}
	if err := items.Create(ctx, chest); err != nil {
		t.Fatal(err)
	}
	itemService := appitem.NewService(items, logger)
	itemService.SetGameDataManager(manager)
	repo, spender, counts := newFakeDatedQuestRepo(), &chestSpender{item: chest}, &fakeDailyCounts{done: map[string]int{}}
	service := NewService(repo, logger)
	service.SetGameDataManager(manager)
	service.SetCharacterRepository(&questTestCharacterRepo{char: &domainchar.Character{ID: 1, Level: 60}})
	service.SetItemService(itemService)
	service.SetDailyCounts(counts)
	service.SetHandIn(spender, func(ctx context.Context, h HandIn) error {
		if counts.done[h.Kind] >= h.Most {
			return ErrHandInLimit
		}
		_, err := counts.Add(ctx, h.CharacterID, h.Day, h.Kind, 1)
		return err
	})
	return service, spender, counts, repo
}

func takeChestQuest(t *testing.T, repo *fakeDatedQuestRepo) {
	t.Helper()
	progress := &domainquest.QuestProgress{CharacterID: 1, QuestID: supplyChestQuest, Status: domainquest.QuestStatusActive, StartedAt: time.Now(),
		Objectives: []domainquest.Objective{{Type: domainquest.ObjectiveCollectItem, Target: supplyChest, Required: 1, ItemTableType: 29}}}
	if err := repo.Save(context.Background(), progress); err != nil {
		t.Fatal(err)
	}
}

func TestHandIn_FiveTimesADay(t *testing.T) {
	service, spender, _, repo := newChestService(t, 9)
	for round := 1; round <= 6; round++ {
		takeChestQuest(t, repo)
		_, rewards, err := service.CompleteQuest(context.Background(), 1, supplyChestQuest)
		if round == 6 {
			if !errors.Is(err, ErrHandInLimit) {
				t.Fatalf("a sixth time: %v", err)
			}
			break
		}
		if err != nil || rewards["currencyChanges"].(map[string]int64)["money"] != 100000 {
			t.Fatalf("round %d: %v, %v", round, rewards, err)
		}
		done, err := service.GetCompletedQuestIDs(context.Background(), 1)
		if err != nil || containsInt(done, supplyChestQuest) != (round == 5) {
			t.Fatalf("round %d: done %v, %v", round, done, err)
		}
	}
	if spender.silver != 500000 || spender.item.StackCount != 4 {
		t.Fatalf("%d silver, %d chests", spender.silver, spender.item.StackCount)
	}
}

func TestHandIn_NeedsAChestAndReadableCounts(t *testing.T) {
	service, spender, counts, repo := newChestService(t, 0)
	takeChestQuest(t, repo)
	if _, _, err := service.CompleteQuest(context.Background(), 1, supplyChestQuest); err == nil || spender.silver != 0 {
		t.Fatalf("without a chest: %v, %d silver", err, spender.silver)
	}
	service.SetDailyCounts(brokenCounts{counts})
	if done, err := service.GetCompletedQuestIDs(context.Background(), 1); err != nil || !containsInt(done, supplyChestQuest) {
		t.Fatalf("open without counts: %v, %v", done, err)
	}
}
