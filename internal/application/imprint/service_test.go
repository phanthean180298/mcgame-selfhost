// Open-sourced by BaoLT

// Imprint pages open once, rise one level at a time, and packs sell out each day.
package imprint

import (
	"context"
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"
)

type fakeStates struct {
	version int
	raw     []byte
}

func (m *fakeStates) Get(context.Context, int64, string) (int, []byte, error) {
	return m.version, m.raw, nil
}

func (m *fakeStates) Save(_ context.Context, _ int64, _ string, version int, raw []byte) (bool, error) {
	if version != m.version {
		return false, nil
	}
	m.version, m.raw = version+1, raw
	return true, nil
}

type fakeData struct{}

func (fakeData) GetMytcSuit(id int) *models.MytcSuitTemplate {
	return &models.MytcSuitTemplate{ID: int64(id), M1: 1, M2: 2, M3: 3}
}

func (fakeData) FindMytcDetail(page, level int) *models.MytcDetailTemplate {
	if page > 8 || level > MaxLevel {
		return nil
	}
	return &models.MytcDetailTemplate{C1: "1:150|6:120", C2: "1:300||58:4", Cost: float64(level * 10)}
}

func (fakeData) FindByID(context.Context, int64) (*character.Character, error) {
	return &character.Character{ClassID: 2}, nil
}

func TestPages(t *testing.T) {
	ctx, s := context.Background(), NewService(&fakeStates{}, fakeData{}, fakeData{})
	if _, _, err := s.LevelCost(ctx, 1, 1); !errors.Is(err, ErrClosed) {
		t.Fatalf("closed page: %v", err)
	}
	for _, page := range []int{1, 2} {
		if _, err := s.Open(ctx, 1, page); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.Open(ctx, 1, 1); !errors.Is(err, ErrOpen) {
		t.Fatalf("opened twice: %v", err)
	}
	if _, err := s.Open(ctx, 1, 9); !errors.Is(err, ErrPage) {
		t.Fatalf("no such page: %v", err)
	}
	for level := 1; level < MaxLevel; level++ {
		from, cost, err := s.LevelCost(ctx, 1, 1)
		if err != nil || from != level || cost != (level+1)*10 {
			t.Fatalf("level %d: %d %d %v", level, from, cost, err)
		}
		if _, err := s.LevelUp(ctx, 1, 1, from); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := s.LevelUp(ctx, 1, 1, 9); !errors.Is(err, ErrRetry) {
		t.Fatalf("stale level: %v", err)
	}
	if _, _, err := s.LevelCost(ctx, 1, 1); !errors.Is(err, ErrMax) {
		t.Fatalf("highest level: %v", err)
	}
	props, err := s.Props(ctx, 1)
	if err != nil || props[1] != 600 || props[58] != 8 || props[6] != 0 {
		t.Fatalf("%v %v", props, err)
	}
}

func TestPacksSellOutEachDay(t *testing.T) {
	ctx, s := context.Background(), NewService(&fakeStates{}, fakeData{}, fakeData{})
	today := time.Date(2026, 12, 23, 12, 0, 0, 0, time.UTC)
	s.now = func() time.Time { return today }
	for range 3 {
		if _, err := s.Buy(ctx, 1, 3); err != nil {
			t.Fatal(err)
		}
	}
	if book, err := s.Buy(ctx, 1, 3); !errors.Is(err, ErrSoldOut) || book.Left(3) != 0 || book.Left(1) != 3 {
		t.Fatalf("%+v %v", book, err)
	}
	today = today.AddDate(0, 0, 1)
	if _, err := s.Buy(ctx, 1, 3); err != nil {
		t.Fatalf("next day: %v", err)
	}
}
