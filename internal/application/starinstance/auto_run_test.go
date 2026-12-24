package starinstance

import (
	"context"
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/application/mail"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

type runMemory struct {
	version int
	raw     []byte
}

func (m *runMemory) Get(context.Context, int64, string) (int, []byte, error) {
	return m.version, m.raw, nil
}

func (m *runMemory) Save(_ context.Context, _ int64, _ string, version int, raw []byte) (bool, error) {
	if version != m.version {
		return false, nil
	}
	m.version, m.raw = version+1, raw
	return true, nil
}

type prizeWorld struct {
	items, medals map[int]int
	mailed        int
	free          int
}

func (w *prizeWorld) PlansOf(code string) []*models.PlanTemplate {
	if code != "10-1-2" {
		return nil
	}
	return []*models.PlanTemplate{
		{ID: 1, Ii: 3316, N: 3, R: 1, Ti: ItemTable},
		{ID: 2, Ii: 3346, N: 1, R: 0, Ti: ItemTable},
		{ID: 3, Ii: 34, N: 1, R: 0.06, B: 1, Ti: medalTable},
	}
}

func (w *prizeWorld) AddItemWithBindAndColor(_ context.Context, _ int64, id int, _ domainitem.ItemType, count int, bound bool, _ int) (*domainitem.Item, error) {
	if w.free == 0 {
		return nil, pkgerrors.ErrInventoryFull
	}
	w.items[id] += count
	return &domainitem.Item{TemplateID: id, StackCount: count, IsBound: bound}, nil
}

func (w *prizeWorld) GetBagRemainingSlots(context.Context, int64) (int, error) { return w.free, nil }

func (w *prizeWorld) AddMedalToBag(_ context.Context, _ int64, id, count int) (int, int, error) {
	w.medals[id] += count
	return 1, w.medals[id], nil
}

func (w *prizeWorld) SendCampaign(_ context.Context, campaign mail.Campaign, _ bool) (int64, bool, error) {
	w.mailed += campaign.StackCount
	return 1, true, nil
}

type runWorld struct {
	*prizeWorld
	svc           *Service
	char          *domainchar.Character
	now           time.Time
	grouped, busy bool
}

func newRunWorld(t *testing.T) *runWorld {
	t.Helper()
	w := &runWorld{
		prizeWorld: &prizeWorld{items: map[int]int{}, medals: map[int]int{}, free: 5},
		char:       &domainchar.Character{ID: 1, Level: 120, Gold: 100}, now: time.Date(2026, 5, 11, 12, 0, 0, 0, time.UTC),
	}
	w.svc = newTestService(newFakeCharRepo(w.char), newFakeFeatureRepo(), func() time.Time { return w.now })
	w.svc.SetPrizes(w, w, w)
	w.svc.SetPrizeMail(w)
	w.svc.prizes.roll = func() float64 { return 0.5 }
	w.svc.SetAutoRuns(&runMemory{},
		func(context.Context, int64) (bool, error) { return w.grouped, nil },
		func(context.Context, int64) (bool, error) { return w.busy, nil },
		func(context.Context, int64, int, int) (int64, int64, error) { return 0, 7, nil })
	state := defaultWarMapState(20260511)
	state.Scores[2][1] = 50
	if err := w.svc.saveState(context.Background(), 1, state); err != nil {
		t.Fatal(err)
	}
	return w
}

func (w *runWorld) begin(t *testing.T, fights int) {
	t.Helper()
	if _, err := w.svc.OpenAutoRun(context.Background(), 1, 1, 2); err != nil {
		t.Fatalf("open: %v", err)
	}
	if _, err := w.svc.StartAutoRun(context.Background(), 1, 1, fights); err != nil {
		t.Fatalf("start: %v", err)
	}
}

func (w *runWorld) used(t *testing.T) int {
	t.Helper()
	state, err := w.svc.dailyState(context.Background(), 1)
	if err != nil {
		t.Fatal(err)
	}
	return state.DailyUsed
}

func TestAutoRunPaysEveryFightOnce(t *testing.T) {
	w, ctx := newRunWorld(t), context.Background()
	w.begin(t, 3)
	if w.used(t) != 3 {
		t.Fatalf("used %d attempts, want 3", w.used(t))
	}
	w.now = w.now.Add(8 * time.Minute)
	if early, err := w.svc.StopAutoRun(ctx, 1, true); err != nil || early.Left != time.Minute {
		t.Fatalf("early end: %+v, %v", early, err)
	}
	w.now = w.now.Add(time.Minute)
	result, err := w.svc.StopAutoRun(ctx, 1, true)
	if err != nil || result.Fights != 3 || len(result.PlanIDs) != 3 {
		t.Fatalf("end: %+v, %v", result, err)
	}
	if w.items[3316] != 9 || w.items[3346] != 0 || w.char.MoneyBind != 21 || w.char.StarPnt != 60 || w.char.Gold != 100 {
		t.Fatalf("items %v, char %+v", w.items, w.char)
	}
	if _, err := w.svc.StopAutoRun(ctx, 1, true); !errors.Is(err, ErrAutoRunClosed) {
		t.Fatalf("second end: %v", err)
	}
}

func TestStoppedRunPaysFinishedFightsAndGivesAttemptsBack(t *testing.T) {
	w := newRunWorld(t)
	w.begin(t, 3)
	w.now = w.now.Add(4 * time.Minute)
	result, err := w.svc.StopAutoRun(context.Background(), 1, false)
	if err != nil || result.Fights != 1 || w.items[3316] != 3 || w.used(t) != 1 {
		t.Fatalf("%+v, %v, items %v, used %d", result, err, w.items, w.used(t))
	}
}

func TestStoppedRunGivesNothingBackOnTheNextDay(t *testing.T) {
	w := newRunWorld(t)
	w.now = w.now.Add(11*time.Hour + 59*time.Minute)
	w.begin(t, 2)
	w.now = w.now.Add(2 * time.Minute)
	result, err := w.svc.StopAutoRun(context.Background(), 1, false)
	if err != nil || result.Fights != 0 || w.used(t) != 0 {
		t.Fatalf("%+v, %v, used %d", result, err, w.used(t))
	}
}

func TestFinishByGoldCostsOneGoldForTwoMinutesLeft(t *testing.T) {
	for name, tc := range map[string]struct {
		wait time.Duration
		cost int64
	}{"not started": {0, 5}, "four minutes in": {4 * time.Minute, 3}, "already over": {time.Hour, 0}} {
		t.Run(name, func(t *testing.T) {
			w := newRunWorld(t)
			if _, err := w.svc.OpenAutoRun(context.Background(), 1, 1, 2); err != nil {
				t.Fatal(err)
			}
			if tc.wait > 0 {
				w.begin(t, 3)
				w.now = w.now.Add(tc.wait)
			}
			result, err := w.svc.FinishAutoRunByGold(context.Background(), 1, 1, 3)
			if err != nil || result.Fights != 3 || w.char.Gold != 100-tc.cost || w.used(t) != 3 {
				t.Fatalf("%+v, %v, gold %d", result, err, w.char.Gold)
			}
		})
	}
}

func TestAutoRunRefusals(t *testing.T) {
	for name, tc := range map[string]struct {
		prepare func(*runWorld)
		fights  int
		want    error
	}{
		"in a group":      {func(w *runWorld) { w.grouped = true }, 1, ErrAutoRunGroup},
		"loop quest runs": {func(w *runWorld) { w.busy = true }, 1, ErrAutoRunRunning},
		"bag full":        {func(w *runWorld) { w.free = 0 }, 1, ErrAutoRunBag},
		"too many fights": {func(*runWorld) {}, 6, ErrAutoRunTimes},
		"no fights":       {func(*runWorld) {}, 0, ErrAutoRunTimes},
		"negative fights": {func(*runWorld) {}, -3, ErrAutoRunTimes},
	} {
		t.Run(name, func(t *testing.T) {
			w, ctx := newRunWorld(t), context.Background()
			if _, err := w.svc.OpenAutoRun(ctx, 1, 1, 2); err != nil {
				t.Fatal(err)
			}
			tc.prepare(w)
			if _, err := w.svc.StartAutoRun(ctx, 1, 1, tc.fights); !errors.Is(err, tc.want) {
				t.Fatalf("start: got %v, want %v", err, tc.want)
			}
			if _, err := w.svc.FinishAutoRunByGold(ctx, 1, 1, tc.fights); !errors.Is(err, tc.want) {
				t.Fatalf("by gold: got %v, want %v", err, tc.want)
			}
			if w.used(t) != 0 || w.char.Gold != 100 {
				t.Fatalf("a refused run cost %d attempts, gold left %d", w.used(t), w.char.Gold)
			}
		})
	}
}

func TestAutoRunNeedsAWinAtThatDifficulty(t *testing.T) {
	w := newRunWorld(t)
	if _, err := w.svc.OpenAutoRun(context.Background(), 1, 1, 3); !errors.Is(err, ErrAutoRunFirst) {
		t.Fatalf("got %v", err)
	}
	if _, err := w.svc.StartAutoRun(context.Background(), 1, 1, 1); !errors.Is(err, ErrAutoRunClosed) {
		t.Fatalf("start without the panel: %v", err)
	}
}

func TestGivePrizesMailsItemsWhenTheBagIsFull(t *testing.T) {
	w := newRunWorld(t)
	w.free = 0
	w.svc.prizes.roll = func() float64 { return 0.01 }
	given, _ := w.svc.GivePrizes(context.Background(), 1, 1, 2, 1)
	if len(given) != 2 || !given[0].Mailed || w.mailed != 3 || w.medals[34] != 1 {
		t.Fatalf("given %+v, mailed %d, medals %v", given, w.mailed, w.medals)
	}
}

func TestNextDifficultyNeedsTheOneBefore(t *testing.T) {
	w := newRunWorld(t)
	fight := func() error { return nil }
	if got, err := w.svc.ClickWarMap(context.Background(), 1, nil, 1, 4, fight); err != nil || got.Code != ClickNoPrevious {
		t.Fatalf("level 4: %+v, %v", got, err)
	}
	if got, err := w.svc.ClickWarMap(context.Background(), 1, nil, 1, 3, fight); err != nil || got.Code != ClickAccepted || got.LeaderUsed != 1 {
		t.Fatalf("level 3: %+v, %v", got, err)
	}
}

func TestAPoorWinStillCountsAsWon(t *testing.T) {
	w := newRunWorld(t)
	if _, err := w.svc.OnBattleEnd(context.Background(), 1, 5, 1, 5, 900, true); err != nil {
		t.Fatal(err)
	}
	state, _ := w.svc.dailyState(context.Background(), 1)
	if state.Scores[1][5] != leastWinScore {
		t.Fatalf("score %v", state.Scores[1][5])
	}
}
