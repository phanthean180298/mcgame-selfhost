// Checks who may let a loop quest run on its own, and that a run is charged once and paid once.
package quest

import (
	"context"
	"errors"
	"testing"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	domainquest "mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/gamedata/predef"

	"go.uber.org/zap"
)

type autoLoopMemory struct {
	version int
	raw     []byte
}

func (m *autoLoopMemory) Get(context.Context, int64, string) (int, []byte, error) {
	return m.version, m.raw, nil
}

func (m *autoLoopMemory) Save(_ context.Context, _ int64, _ string, version int, raw []byte) (bool, error) {
	if version != m.version {
		return false, nil
	}
	m.version, m.raw = version+1, raw
	return true, nil
}

type autoLoopWorld struct {
	svc     *Service
	char    *domainchar.Character
	loops   *fakeLoopRepo
	grouped bool
	vip     bool
}

func newAutoLoopWorld(t *testing.T) *autoLoopWorld {
	t.Helper()
	w := &autoLoopWorld{char: &domainchar.Character{ID: 1, Level: 100, Money: 1_000_000, Gold: 100, Spirituality: "0"}, loops: newFakeLoopRepo(), vip: true}
	manager := newLoopTestManager(t, []models.QuestLoopTemplate{
		{ID: practiceLoop, Num: 20, Refresh: 600, MinLevel: 70, MaxLevel: 160},
		{ID: divineLoop, Num: 10, Refresh: 600, MinLevel: 50, MaxLevel: 160},
	}, nil)
	w.svc = NewService(newQuestTestQuestRepo(), zap.NewNop())
	w.svc.SetGameDataManager(manager)
	w.svc.SetCharacterRepository(&questTestCharacterRepo{char: w.char})
	w.svc.SetLoopRepository(w.loops)
	w.svc.SetAutoLoops(&autoLoopMemory{},
		func(context.Context, int64) (bool, error) { return w.grouped, nil },
		func(context.Context, int64, int) (bool, error) { return w.vip, nil })
	return w
}

func (w *autoLoopWorld) pass(t *testing.T, waited time.Duration) {
	t.Helper()
	version, state, err := w.svc.loadAutoLoop(context.Background(), 1)
	if err != nil {
		t.Fatal(err)
	}
	state.Start -= waited.Milliseconds()
	if err := w.svc.saveAutoLoop(context.Background(), 1, version, state); err != nil {
		t.Fatal(err)
	}
}

func TestAutoLoopRefusals(t *testing.T) {
	ctx := context.Background()
	for name, tc := range map[string]struct {
		task    int
		prepare func(*autoLoopWorld)
		want    error
	}{
		"unknown task":           {task: 7, prepare: func(*autoLoopWorld) {}, want: ErrAutoLoopClosed},
		"practice never by hand": {task: autoPracticeTask, prepare: func(*autoLoopWorld) {}, want: ErrAutoLoopFirst},
		"divine without VIP":     {task: autoDivineTask, prepare: func(w *autoLoopWorld) { w.vip = false }, want: ErrAutoLoopRight},
		"in a group":             {task: autoDivineTask, prepare: func(w *autoLoopWorld) { w.grouped = true }, want: ErrAutoLoopGroup},
		"too little silver":      {task: autoDivineTask, prepare: func(w *autoLoopWorld) { w.char.Money = 1 }, want: ErrAutoLoopMoney},
		"already doing it": {task: autoDivineTask, prepare: func(w *autoLoopWorld) {
			w.loops.states[1] = map[int]*domainquest.LoopState{divineLoop: {CharacterID: 1, LoopID: divineLoop, Active: true}}
		}, want: ErrAutoLoopTaken},
	} {
		t.Run(name, func(t *testing.T) {
			w := newAutoLoopWorld(t)
			tc.prepare(w)
			money := w.char.Money
			if _, err := w.svc.StartAutoLoop(ctx, 1, tc.task); !errors.Is(err, tc.want) {
				t.Fatalf("got %v, want %v", err, tc.want)
			}
			if w.char.Money != money {
				t.Fatal("a refused run must cost nothing")
			}
		})
	}
}

func TestAutoPracticePaysTheClientTableOnce(t *testing.T) {
	ctx := context.Background()
	w := newAutoLoopWorld(t)
	w.svc.rememberLoopDone(ctx, 1, practiceLoop)
	if _, err := w.svc.StartAutoLoop(ctx, 1, autoPracticeTask); err != nil {
		t.Fatal(err)
	}
	if w.char.Money != 1_000_000-autoLoopSilver {
		t.Fatalf("silver left %d", w.char.Money)
	}
	if can, _ := w.svc.CanTakeLoop(ctx, 1, practiceLoop); can {
		t.Fatal("the loop must not be taken by hand while it runs on its own")
	}
	early, err := w.svc.StopAutoLoop(ctx, 1, true)
	if err != nil || early.Left <= 0 || early.Exp != 0 {
		t.Fatalf("a run that is not over must not pay: %+v %v", early, err)
	}
	w.pass(t, 30*time.Minute)
	result, err := w.svc.StopAutoLoop(ctx, 1, true)
	if err != nil {
		t.Fatal(err)
	}
	if want := loopTotalExp(practiceLoop, 20, 100); result.Exp != want || !result.Finished || want < predef.BasicGetExp[100] {
		t.Fatalf("exp %d, want %d", result.Exp, want)
	}
	if _, err := w.svc.StopAutoLoop(ctx, 1, true); !errors.Is(err, ErrAutoLoopClosed) {
		t.Fatalf("a run must pay once, got %v", err)
	}
	if _, err := w.svc.StartAutoLoop(ctx, 1, autoPracticeTask); !errors.Is(err, ErrAutoLoopTaken) {
		t.Fatalf("the practice loop is for the next day, got %v", err)
	}
}

type fixedSpiritRate int64

func (f fixedSpiritRate) SpiritRate(context.Context, int64) int64 { return int64(f) }

func TestDoubleSpiritBuffCountsForTheAutomaticRun(t *testing.T) {
	ctx := context.Background()
	w := newAutoLoopWorld(t)
	w.svc.SetSpiritRates(fixedSpiritRate(2))
	if _, err := w.svc.StartAutoLoop(ctx, 1, autoDivineTask); err != nil {
		t.Fatal(err)
	}
	w.pass(t, 3*autoRoundTime+time.Second)
	result, err := w.svc.StopAutoLoop(ctx, 1, false)
	if err != nil || result.Spirit != 12*divineStep || w.char.Spirituality != "12000" {
		t.Fatalf("three rounds must pay double: %+v %v, points %s", result, err, w.char.Spirituality)
	}
}

func TestAutoDivineStopAndGold(t *testing.T) {
	ctx := context.Background()
	w := newAutoLoopWorld(t)
	if _, err := w.svc.StartAutoLoop(ctx, 1, autoDivineTask); err != nil {
		t.Fatal(err)
	}
	w.pass(t, 3*autoRoundTime+time.Second)
	result, err := w.svc.StopAutoLoop(ctx, 1, false)
	if err != nil || result.Rounds != 3 || result.Finished || result.Spirit != 6*divineStep || w.char.Spirituality != "6000" {
		t.Fatalf("three rounds must pay: %+v %v, points %s", result, err, w.char.Spirituality)
	}

	w = newAutoLoopWorld(t)
	if _, err := w.svc.StartAutoLoop(ctx, 1, autoDivineTask); err != nil {
		t.Fatal(err)
	}
	w.pass(t, 5*autoRoundTime)
	if result, err = w.svc.FinishAutoLoopByGold(ctx, 1, autoDivineTask); err != nil || !result.Finished || w.char.Gold != 90 {
		t.Fatalf("half a run costs half the gold: %+v %v, gold %d", result, err, w.char.Gold)
	}

	w = newAutoLoopWorld(t)
	if result, err = w.svc.FinishAutoLoopByGold(ctx, 1, autoDivineTask); err != nil || !result.Finished || w.char.Gold != 80 || w.char.Money != 1_000_000 {
		t.Fatalf("a whole run at once costs 20 gold: %+v %v, gold %d", result, err, w.char.Gold)
	}
}
