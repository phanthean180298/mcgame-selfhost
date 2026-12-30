// Checks that a sweep is charged once, runs in order while away, and pays once with the client's own numbers.
package autotask

import (
	"context"
	"errors"
	"testing"
	"time"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/predef"

	"go.uber.org/zap"
)

type memory struct {
	version int
	raw     []byte
	char    *character.Character
	things  map[int]int
}

func (m *memory) Get(context.Context, int64, string) (int, []byte, error) {
	return m.version, m.raw, nil
}

func (m *memory) Save(_ context.Context, _ int64, _ string, version int, raw []byte) (bool, error) {
	if version != m.version {
		return false, nil
	}
	m.version, m.raw = version+1, raw
	return true, nil
}

func (m *memory) FindByID(context.Context, int64) (*character.Character, error) { return m.char, nil }
func (m *memory) Update(context.Context, *character.Character) error            { return nil }
func (m *memory) CountCarriedItemsByTemplateID(_ context.Context, _ int64, templateID int) (int, error) {
	return m.things[templateID], nil
}

func (m *memory) ConsumeCarriedItemsByTemplateID(_ context.Context, _ int64, templateID int, count int) ([]appitem.InventoryChange, error) {
	if m.things[templateID] < count {
		return nil, errors.New("none")
	}
	m.things[templateID] -= count
	return []appitem.InventoryChange{{Item: &item.Item{TemplateID: templateID, StackCount: m.things[templateID]}, Deleted: m.things[templateID] == 0}}, nil
}

func setup(level, books int) (*Service, *memory, *time.Time) {
	m := &memory{char: &character.Character{ID: 1, Level: level, Money: 1_000_000, Gold: 100}, things: map[int]int{sweepBookItem: books}}
	for _, d := range dungeons {
		m.things[d.entry] = 3
	}
	now := time.Date(2026, 12, 23, 9, 0, 0, 0, time.Local)
	s := NewService(m, m, m, zap.NewNop())
	s.now = func() time.Time { return now }
	return s, m, &now
}

func TestSweepRunsQueuedDungeonsInOrderAndPaysOnce(t *testing.T) {
	s, m, now := setup(120, 0)
	ctx := context.Background()
	for _, id := range []int{1, 10} {
		if _, err := s.Start(ctx, 1, id); err != nil {
			t.Fatalf("start %d: %v", id, err)
		}
	}
	if m.char.Money != 1_000_000-200_000-150_000 {
		t.Fatalf("silver left = %d", m.char.Money)
	}
	if _, err := s.Start(ctx, 1, 2); !errors.Is(err, ErrNoTurns) {
		t.Fatalf("third start = %v, want ErrNoTurns", err)
	}
	if m.char.Money != 650_000 {
		t.Fatalf("a refused start was charged: %d", m.char.Money)
	}
	if _, err := s.Claim(ctx, 1, 1); !errors.Is(err, ErrNothing) {
		t.Fatalf("early claim = %v", err)
	}
	*now = now.Add(18*time.Minute + 21*time.Minute)
	got, err := s.Claim(ctx, 1, 10)
	if err != nil {
		t.Fatal(err)
	}
	wantExp, wantSilver := dungeons[10].reward(120, 7)
	if got.Exp != wantExp || m.char.MoneyBind != wantSilver || wantExp != 7*int64(float64(predef.BasicGetExp[120])*2.14+0.5) {
		t.Fatalf("paid %d exp and %d silver", got.Exp, m.char.MoneyBind)
	}
	if _, err := s.Claim(ctx, 1, 10); !errors.Is(err, ErrNothing) {
		t.Fatalf("second claim = %v, want ErrNothing", err)
	}
}

func TestSweepCancelKeepsOnlyFinishedBattles(t *testing.T) {
	s, _, now := setup(100, 0)
	ctx := context.Background()
	if _, err := s.Start(ctx, 1, 1); err != nil {
		t.Fatal(err)
	}
	*now = now.Add(7 * time.Minute)
	if _, err := s.Cancel(ctx, 1, 1); err != nil {
		t.Fatal(err)
	}
	got, err := s.Claim(ctx, 1, 1)
	if err != nil {
		t.Fatal(err)
	}
	if want, _ := dungeons[1].reward(100, 2); got.Exp != want {
		t.Fatalf("exp = %d, want %d", got.Exp, want)
	}
}

func TestSweepByGoldChargesTheTimeLeft(t *testing.T) {
	s, m, now := setup(60, 1)
	ctx := context.Background()
	if _, err := s.Start(ctx, 1, 1); err != nil {
		t.Fatal(err)
	}
	*now = now.Add(9 * time.Minute)
	if price, err := s.FinishPrice(ctx, 1, 1); err != nil || price != 5 {
		t.Fatalf("price = %d, %v", price, err)
	}
	for range 2 {
		if _, err := s.FinishByGold(ctx, 1, 1); err != nil {
			t.Fatal(err)
		}
	}
	if m.char.Gold != 95 {
		t.Fatalf("gold = %d, want 95", m.char.Gold)
	}
}

func TestSweepOpensADungeonNeverPlayed(t *testing.T) {
	s, m, _ := setup(120, 0)
	if _, err := s.Start(context.Background(), 1, 4); err != nil || m.char.Money != 850_000 {
		t.Fatalf("start = %v, silver left = %d", err, m.char.Money)
	}
	if _, err := s.Start(context.Background(), 1, 16); !errors.Is(err, ErrClosed) || m.char.Money != 850_000 {
		t.Fatalf("closed dungeon = %v", err)
	}
}

func TestSweepTakesTheEntryThingAndStopsAfterThreeADay(t *testing.T) {
	s, m, now := setup(120, 9)
	m.char.Money = 10_000_000
	ctx := context.Background()
	entry := dungeons[4].entry
	for run, id := range []int{4, 5, 6} {
		got, err := s.Start(ctx, 1, id)
		if err != nil {
			t.Fatalf("run %d: %v", run+1, err)
		}
		if got.Used[0].TemplateID != entry || m.things[entry] != 2-run {
			t.Fatalf("run %d took %+v, left %d", run+1, got.Used[0], m.things[entry])
		}
		if _, err := s.FinishByGold(ctx, 1, id); err != nil {
			t.Fatal(err)
		}
		if _, err := s.Claim(ctx, 1, id); err != nil {
			t.Fatal(err)
		}
	}
	m.things[entry] = 3
	silver := m.char.Money
	if _, err := s.Start(ctx, 1, 4); !errors.Is(err, ErrDaily) {
		t.Fatalf("fourth run = %v, want ErrDaily", err)
	}
	if m.things[entry] != 3 || m.char.Money != silver {
		t.Fatal("a refused run was charged")
	}
	if _, err := s.Start(ctx, 1, 1); err != nil {
		t.Fatalf("another dungeon: %v", err)
	}
	*now = now.Add(24 * time.Hour)
	if _, err := s.Start(ctx, 1, 4); err != nil {
		t.Fatalf("the next day: %v", err)
	}
}

func TestSweepNeedsTheEntryThing(t *testing.T) {
	s, m, _ := setup(120, 1)
	m.things[dungeons[2].entry] = 0
	if _, err := s.Start(context.Background(), 1, 2); !errors.Is(err, ErrNoEntry) || m.char.Money != 1_000_000 || m.version != 0 {
		t.Fatalf("start = %v, silver %d, saved %d times", err, m.char.Money, m.version)
	}
}
