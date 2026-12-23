// Checks that a sweep is charged once, runs in order while away, and pays once with the client's own numbers.
package autotask

import (
	"context"
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/predef"

	"go.uber.org/zap"
)

type memory struct {
	version int
	raw     []byte
	char    *character.Character
	books   int
	done    []int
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
func (m *memory) GetCompletedQuestIDs(context.Context, int64) ([]int, error)    { return m.done, nil }
func (m *memory) ConsumeItemByTemplateID(context.Context, int64, int) (*item.Item, error) {
	if m.books == 0 {
		return nil, errors.New("none")
	}
	m.books--
	return &item.Item{}, nil
}

func setup(level, books int) (*Service, *memory, *time.Time) {
	m := &memory{char: &character.Character{ID: 1, Level: level, Money: 1_000_000, Gold: 100}, books: books, done: []int{5243, 1463, 5452}}
	now := time.Date(2026, 12, 23, 9, 0, 0, 0, time.Local)
	s := NewService(m, m, m, m, zap.NewNop())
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

func TestSweepNeedsTheDungeonDoneOnce(t *testing.T) {
	s, m, _ := setup(120, 0)
	if _, err := s.Start(context.Background(), 1, 4); !errors.Is(err, ErrNotDone) {
		t.Fatalf("start = %v, want ErrNotDone", err)
	}
	if _, err := s.Start(context.Background(), 1, 16); !errors.Is(err, ErrClosed) || m.char.Money != 1_000_000 {
		t.Fatalf("closed dungeon = %v", err)
	}
}
