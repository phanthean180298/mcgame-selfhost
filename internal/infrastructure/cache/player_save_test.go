// Tests for the save rules: nothing changed during a write is lost, a failed save is retried,
// and a player leaves memory only once stored.
package cache

import (
	"context"
	"errors"
	"testing"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
)

var errDatabaseDown = errors.New("database down")

type hookTransactor struct {
	during func()
	err    error
	calls  int
}

func (h *hookTransactor) WithTx(ctx context.Context, fn func(context.Context) error) error {
	h.calls++
	if h.err != nil {
		return h.err
	}
	if err := fn(ctx); err != nil {
		return err
	}
	if h.during != nil {
		h.during()
	}
	return nil
}

func TestSavePlayer_ChangeDuringWriteStaysDirty(t *testing.T) {
	cache, charRepo, itemRepo, _, _, _ := newTestPlayerCache(t)
	ctx := context.Background()
	charRepo.characters[1] = &character.Character{ID: 1, Name: "start"}
	itemRepo.items[10] = &item.Item{ID: 10, CharacterID: 1, StackCount: 1}
	data, _ := cache.LoadPlayer(ctx, 1)

	data.SetCharacter(&character.Character{ID: 1, Name: "first"})
	data.SetItem(&item.Item{ID: 10, CharacterID: 1, StackCount: 2})
	tx := &hookTransactor{during: func() {
		data.SetCharacter(&character.Character{ID: 1, Name: "second"})
		data.SetItem(&item.Item{ID: 10, CharacterID: 1, StackCount: 3})
	}}
	cache.SetTransactor(tx)

	if err := cache.SavePlayer(ctx, 1); err != nil {
		t.Fatalf("first save: %v", err)
	}
	if !data.IsDirty() {
		t.Fatal("a change made during the write was marked as saved")
	}

	tx.during = nil
	if err := cache.SavePlayer(ctx, 1); err != nil {
		t.Fatalf("second save: %v", err)
	}
	if got := charRepo.characters[1].Name; got != "second" {
		t.Fatalf("stored name = %q, want second", got)
	}
	if got := itemRepo.items[10].StackCount; got != 3 {
		t.Fatalf("stored stack = %d, want 3", got)
	}
	if data.IsDirty() {
		t.Fatal("player still dirty after everything was stored")
	}
}

func TestSaveAndEvict_FailureKeepsPlayerUntilStored(t *testing.T) {
	cache, charRepo, _, _, _, _ := newTestPlayerCache(t)
	ctx := context.Background()
	charRepo.characters[1] = &character.Character{ID: 1, Name: "old"}
	data, _ := cache.LoadPlayer(ctx, 1)
	data.SetCharacter(&character.Character{ID: 1, Name: "new"})
	tx := &hookTransactor{err: errDatabaseDown}
	cache.SetTransactor(tx)

	if err := cache.SaveAndEvict(ctx, 1); !errors.Is(err, errDatabaseDown) {
		t.Fatalf("error = %v, want the database error", err)
	}
	if !cache.HasPlayer(1) || !data.IsDirty() {
		t.Fatal("unsaved player was dropped from memory")
	}

	tx.err = nil
	stats, err := cache.SaveAllDirty(ctx)
	if err != nil || stats.SavedCount != 1 {
		t.Fatalf("retry: stats=%+v err=%v", stats, err)
	}
	if charRepo.characters[1].Name != "new" {
		t.Fatal("retry did not store the change")
	}
	if cache.HasPlayer(1) {
		t.Fatal("offline player stayed in memory after the retry")
	}
}

func TestSaveAndEvict_ReconnectBeforeRetryKeepsPlayer(t *testing.T) {
	cache, charRepo, _, _, _, _ := newTestPlayerCache(t)
	ctx := context.Background()
	charRepo.characters[1] = &character.Character{ID: 1}
	data, _ := cache.LoadPlayer(ctx, 1)
	data.SetCharacter(&character.Character{ID: 1, Name: "new"})
	tx := &hookTransactor{err: errDatabaseDown}
	cache.SetTransactor(tx)
	_ = cache.SaveAndEvict(ctx, 1)

	again, err := cache.LoadPlayer(ctx, 1)
	if err != nil || again != data {
		t.Fatalf("reconnect returned other data: %v", err)
	}
	tx.err = nil
	if _, err := cache.SaveAllDirty(ctx); err != nil {
		t.Fatal(err)
	}
	if !cache.HasPlayer(1) {
		t.Fatal("reconnected player was evicted")
	}
}

func TestSavePlayer_StopsAtFirstErrorAndKeepsMarks(t *testing.T) {
	cache, charRepo, itemRepo, _, _, _ := newTestPlayerCache(t)
	ctx := context.Background()
	charRepo.characters[1] = &character.Character{ID: 1}
	itemRepo.items[10] = &item.Item{ID: 10, CharacterID: 1}
	data, _ := cache.LoadPlayer(ctx, 1)
	data.SetItem(&item.Item{ID: 10, CharacterID: 1, StackCount: 5})
	itemRepo.updateErr = errDatabaseDown

	if err := cache.SavePlayer(ctx, 1); !errors.Is(err, errDatabaseDown) {
		t.Fatalf("error = %v, want the item error", err)
	}
	if !data.IsDirty() {
		t.Fatal("failed save cleared the marks")
	}
}

func TestSaveChangedAssets(t *testing.T) {
	cases := map[string]struct {
		change    func(*PlayerData)
		wantSaves int
	}{
		"nothing":  {change: func(*PlayerData) {}},
		"position": {change: func(p *PlayerData) { p.SetCharacter(&character.Character{ID: 1, Money: 100, PosX: 9}) }},
		"money":    {change: func(p *PlayerData) { p.SetCharacter(&character.Character{ID: 1, Money: 40}) }, wantSaves: 1},
		"item":     {change: func(p *PlayerData) { p.DeleteItem(10) }, wantSaves: 1},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			cache, charRepo, itemRepo, _, _, _ := newTestPlayerCache(t)
			ctx := context.Background()
			charRepo.characters[1] = &character.Character{ID: 1, Money: 100}
			itemRepo.items[10] = &item.Item{ID: 10, CharacterID: 1}
			data, _ := cache.LoadPlayer(ctx, 1)
			tx := &hookTransactor{}
			cache.SetTransactor(tx)

			tc.change(data)
			cache.SaveChangedAssets(ctx, 1)
			cache.SaveChangedAssets(ctx, 1)
			if tx.calls != tc.wantSaves {
				t.Fatalf("saves = %d, want %d", tx.calls, tc.wantSaves)
			}
		})
	}
}
