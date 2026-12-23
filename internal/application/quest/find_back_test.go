// Checks that missed daily quests are paid back once, at the right share and price.
package quest

import (
	"context"
	"sync"
	"testing"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/gamedata/predef"

	"go.uber.org/zap"
)

type fakeDailyCounts struct {
	mu   sync.Mutex
	done map[string]int
}

func (f *fakeDailyCounts) Add(_ context.Context, _ int64, _ time.Time, kind string, step int) (int, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.done[kind] += step
	return f.done[kind], nil
}

func (f *fakeDailyCounts) List(context.Context, int64, time.Time) (map[string]int, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	counts := make(map[string]int, len(f.done))
	for kind, done := range f.done {
		counts[kind] = done
	}
	return counts, nil
}

func (f *fakeDailyCounts) Move(_ context.Context, _ int64, _ time.Time, kind string, from, to int) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.done[kind] != from {
		return false, nil
	}
	f.done[kind] = to
	return true, nil
}

func newFindBackService(t *testing.T, char *domainchar.Character, done map[string]int) *Service {
	t.Helper()
	manager := newLoopTestManager(t,
		[]models.QuestLoopTemplate{{ID: 4, Num: 10}},
		[]models.QuestTemplate{
			{ID: 1, Type: predef.QuestTypeLoop, SubType: "7-4", AwardExpRe: 100},
			{ID: 2, Type: predef.QuestTypeCallboard, AwardExpRe: 50},
		})
	svc := NewService(newQuestTestQuestRepo(), zap.NewNop())
	svc.SetGameDataManager(manager)
	svc.SetCharacterRepository(&questTestCharacterRepo{char: char})
	svc.SetDailyCounts(&fakeDailyCounts{done: done})
	return svc
}

func TestFindBack_PaysOnceForSilverOrGold(t *testing.T) {
	for name, tc := range map[string]struct {
		pay               int
		exp, silver, gold int64
	}{
		"silver": {pay: findBackPaySilver, exp: 700, silver: 700000, gold: 100},
		"gold":   {pay: findBackPayGold, exp: 1000, silver: 1000000, gold: 70},
	} {
		t.Run(name, func(t *testing.T) {
			char := &domainchar.Character{ID: 1, Level: 60, Money: 1000000, Gold: 100}
			svc := newFindBackService(t, char, map[string]int{})
			res, err := svc.FindBack(context.Background(), 1, FindBackOrderKind, tc.pay)
			if err != nil {
				t.Fatal(err)
			}
			want := tc.exp + loopTotalExp(4, 10, 60)*tc.exp/1000
			if diff := res.PlayerExp - want; diff < -1 || diff > 1 || char.Money != tc.silver || char.Gold != tc.gold {
				t.Fatalf("exp %d money %d gold %d", res.PlayerExp, char.Money, char.Gold)
			}
			if _, err := svc.FindBack(context.Background(), 1, FindBackOrderKind, tc.pay); err != ErrFindBackNothing {
				t.Fatalf("second claim: %v", err)
			}
		})
	}
}

func TestFindBack_Refuses(t *testing.T) {
	poor := &domainchar.Character{ID: 1, Level: 60}
	if _, err := newFindBackService(t, poor, map[string]int{}).FindBack(context.Background(), 1, FindBackOrderKind, findBackPayGold); err != ErrFindBackMoney {
		t.Fatalf("poor: %v", err)
	}
	rich := &domainchar.Character{ID: 1, Level: 60, Gold: 100, Money: 1000000}
	if _, err := newFindBackService(t, rich, map[string]int{}).FindBack(context.Background(), 1, FindBackPracticeKind, findBackPayGold); err != ErrFindBackLevel {
		t.Fatalf("level: %v", err)
	}
	if _, err := newFindBackService(t, rich, map[string]int{}).FindBack(context.Background(), 1, FindBackOrderKind, 9); err != ErrFindBackMoney {
		t.Fatalf("unknown payment: %v", err)
	}
	fresh := &domainchar.Character{ID: 1, Level: 60, Gold: 100, CreatedAt: time.Now()}
	if _, err := newFindBackService(t, fresh, map[string]int{}).FindBack(context.Background(), 1, FindBackOrderKind, findBackPayGold); err != ErrFindBackNothing {
		t.Fatalf("new character: %v", err)
	}
}

func TestFindBackBounties_PaysOnlyTheMissingOnes(t *testing.T) {
	char := &domainchar.Character{ID: 1, Level: 60, Gold: 10}
	svc := newFindBackService(t, char, map[string]int{FindBackBountyKind: 7})
	res, err := svc.FindBackBounties(context.Background(), 1, findBackPayGold)
	if err != nil {
		t.Fatal(err)
	}
	if res.PlayerExp != 150 || char.Gold != 5 {
		t.Fatalf("exp %d gold %d", res.PlayerExp, char.Gold)
	}
	data, err := svc.FindBackData(context.Background(), 1)
	if err != nil {
		t.Fatal(err)
	}
	if num := data["num"].(map[string]interface{}); num["xuanshang_num"] != 10 || num[FindBackOrderKind] != 0 {
		t.Fatalf("data: %v", data)
	}
}
