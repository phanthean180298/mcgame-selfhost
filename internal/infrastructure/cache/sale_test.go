// Tests for Sell: an item is paid once, and a refused sale changes nothing.
package cache

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"

	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
)

func TestSell_ManyAtOncePayOnce(t *testing.T) {
	cache, data := newGrantPlayer(t, 1)
	sale := grant.Sale{CharacterID: 1, ItemID: 10, StackCount: 1, MoneyBind: 25}
	var stored, paid atomic.Int64
	var wait sync.WaitGroup
	for range 50 {
		wait.Go(func() {
			_, err := cache.Sell(context.Background(), sale, func(context.Context, grant.Sale) error { stored.Add(1); return nil })
			if err == nil {
				paid.Add(1)
			} else if !errors.Is(err, grant.ErrItemChanged) {
				t.Errorf("error = %v", err)
			}
		})
	}
	wait.Wait()
	if stored.Load() != 1 || paid.Load() != 1 || data.GetCharacter().MoneyBind != 25 || data.GetItem(10) != nil {
		t.Fatalf("stored %d, paid %d, wallet %d, item %v", stored.Load(), paid.Load(), data.GetCharacter().MoneyBind, data.GetItem(10))
	}
	assertWallet(t, data, 100, 10)
}

func TestSell_RefusedChangesNothing(t *testing.T) {
	refused := errors.New("refused")
	good := grant.Sale{CharacterID: 1, ItemID: 10, StackCount: 1, Money: 25}
	cases := map[string]struct {
		change func(*grant.Sale)
		worn   bool
		want   error
	}{
		"database refuses": {want: refused},
		"other count":      {change: func(s *grant.Sale) { s.StackCount = 2 }, want: grant.ErrItemChanged},
		"unknown item":     {change: func(s *grant.Sale) { s.ItemID = 11 }, want: grant.ErrItemChanged},
		"no price":         {change: func(s *grant.Sale) { s.Money = 0 }, want: grant.ErrInvalid},
		"negative price":   {change: func(s *grant.Sale) { s.MoneyBind = -5 }, want: grant.ErrInvalid},
		"offline":          {change: func(s *grant.Sale) { s.CharacterID = 9 }, want: grant.ErrOffline},
		"worn":             {worn: true, want: grant.ErrItemChanged},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			cache, data := newGrantPlayer(t, 1)
			sale := good
			if tc.change != nil {
				tc.change(&sale)
			}
			if tc.worn {
				data.GetItem(10).SlotType = item.SlotTypeEquipped
			}
			if _, err := cache.Sell(context.Background(), sale, func(context.Context, grant.Sale) error { return refused }); !errors.Is(err, tc.want) {
				t.Fatalf("error = %v, want %v", err, tc.want)
			}
			assertWallet(t, data, 100, 10)
			if data.GetItem(10) == nil {
				t.Fatal("the item is gone")
			}
		})
	}
}
