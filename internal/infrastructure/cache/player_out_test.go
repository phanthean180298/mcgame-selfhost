// Tests that a player's stored data is only replaced while nobody loads or plays the character.
package cache

import (
	"context"
	"errors"
	"testing"

	"mcgame-server/internal/domain/character"
)

func outCache(t *testing.T) *PlayerCache {
	t.Helper()
	cache, chars, _, _, _, _ := newTestPlayerCache(t)
	chars.characters[1] = &character.Character{ID: 1}
	return cache
}

func TestRunWhileOut_BlocksLoadingUntilDone(t *testing.T) {
	ctx := context.Background()
	cache := outCache(t)
	err := cache.RunWhileOut(ctx, 1, func(ctx context.Context) error {
		if _, err := cache.LoadPlayer(ctx, 1); !errors.Is(err, ErrPlayerKeptOut) {
			t.Fatalf("load during the work: %v", err)
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := cache.LoadPlayer(ctx, 1); err != nil {
		t.Fatalf("load after the work: %v", err)
	}
	if err := cache.RunWhileOut(ctx, 1, func(context.Context) error { return nil }); !errors.Is(err, ErrPlayerInGame) {
		t.Fatalf("work on a loaded player: %v", err)
	}
}

func TestRunWhileOut_WaitsForNoLoadAndFreesAfterAFailure(t *testing.T) {
	ctx := context.Background()
	cache := outCache(t)
	broken := errors.New("broken")
	var during error
	cache.SetBeforeLoad(func(ctx context.Context, charID int64) {
		during = cache.RunWhileOut(ctx, charID, func(context.Context) error { return nil })
	})
	if err := cache.RunWhileOut(ctx, 1, func(context.Context) error { return broken }); !errors.Is(err, broken) {
		t.Fatal(err)
	}
	if _, err := cache.LoadPlayer(ctx, 1); err != nil {
		t.Fatal(err)
	}
	if !errors.Is(during, ErrPlayerInGame) {
		t.Fatalf("work during a load: %v", during)
	}
}
