// Tests for TradeExchange: both sides move together or not at all.
package cache

import (
	"context"
	"errors"
	"sync"
	"testing"

	"mcgame-server/internal/application/trade"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/pet"
)

type fakeTradeStore struct {
	mu     sync.Mutex
	err    error
	calls  int
	during func()
}

func (f *fakeTradeStore) ExecuteTrade(context.Context, trade.Side, trade.Side, []TradeItemMove, []TradeItemMove) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.calls++
	if f.during != nil {
		f.during()
	}
	return f.err
}

func tradeItems() map[int64]*item.Item {
	return map[int64]*item.Item{
		10: {ID: 10, CharacterID: 1, SlotType: item.SlotTypeBag, SlotIndex: 0, StackCount: 7},
		20: {ID: 20, CharacterID: 2, SlotType: item.SlotTypeBag, SlotIndex: 0, StackCount: 3},
	}
}

func marksOf(id int64) map[int64]string {
	return map[int64]string{id: trade.ItemMark(tradeItems()[id])}
}

func newTradePair(t *testing.T) (*PlayerCache, *PlayerData, *PlayerData) {
	t.Helper()
	cache, charRepo, itemRepo, _, _, _ := newTestPlayerCache(t)
	charRepo.characters[1] = &character.Character{ID: 1, Money: 100, Gold: 10}
	charRepo.characters[2] = &character.Character{ID: 2, Money: 50, Gold: 5}
	for id, it := range tradeItems() {
		itemRepo.items[id] = it
	}
	a, errA := cache.LoadPlayer(context.Background(), 1)
	b, errB := cache.LoadPlayer(context.Background(), 2)
	if err := errors.Join(errA, errB); err != nil {
		t.Fatal(err)
	}
	return cache, a, b
}

func assertWallet(t *testing.T, p *PlayerData, money int64, gold int64) {
	t.Helper()
	if got := p.tradeCurrency(); got.Money != money || got.Gold != gold {
		t.Fatalf("character %d has money=%d gold=%d, want %d and %d", p.CharacterID, got.Money, got.Gold, money, gold)
	}
}

func TestExchange_MovesBothSides(t *testing.T) {
	cache, a, b := newTradePair(t)
	outcome, err := NewTradeExchange(cache, &fakeTradeStore{}).Exchange(context.Background(),
		trade.Side{CharacterID: 1, Money: 100, Gold: 1, ItemIDs: []int64{10}, ItemMarks: marksOf(10)},
		trade.Side{CharacterID: 2, Money: 20, ItemIDs: []int64{20}, ItemMarks: marksOf(20)})
	if err != nil {
		t.Fatal(err)
	}
	assertWallet(t, a, 20, 9)
	assertWallet(t, b, 130, 6)
	if a.GetItem(10) != nil || b.GetItem(20) != nil {
		t.Fatal("an item stayed with its old owner")
	}
	got := b.GetItem(10)
	if got == nil || got.CharacterID != 2 || got.StackCount != 7 {
		t.Fatalf("item 10 arrived as %+v", got)
	}
	if len(outcome.ReceivedByCharacter[1]) != 1 || outcome.CurrencyByCharacter[2].Money != 130 {
		t.Fatalf("unexpected outcome %+v", outcome)
	}
}

func TestExchange_RefusedByDatabaseChangesNothing(t *testing.T) {
	cache, a, b := newTradePair(t)
	store := &fakeTradeStore{err: errDatabaseDown}
	_, err := NewTradeExchange(cache, store).Exchange(context.Background(),
		trade.Side{CharacterID: 1, Money: 100, ItemIDs: []int64{10}, ItemMarks: marksOf(10)},
		trade.Side{CharacterID: 2, ItemIDs: []int64{20}, ItemMarks: marksOf(20)})
	if !errors.Is(err, errDatabaseDown) {
		t.Fatalf("error = %v", err)
	}
	assertWallet(t, a, 100, 10)
	assertWallet(t, b, 50, 5)
	if a.GetItem(10) == nil || b.GetItem(20) == nil {
		t.Fatal("a refused trade lost an item")
	}
}

func TestExchange_OfferIsOutOfReachDuringTheWrite(t *testing.T) {
	cache, a, _ := newTradePair(t)
	store := &fakeTradeStore{during: func() {
		if a.GetItem(10) != nil || a.tradeCurrency().Money != 0 {
			t.Error("the offer could still be spent while the trade was being written")
		}
	}}
	if _, err := NewTradeExchange(cache, store).Exchange(context.Background(),
		trade.Side{CharacterID: 1, Money: 100, ItemIDs: []int64{10}, ItemMarks: marksOf(10)},
		trade.Side{CharacterID: 2}); err != nil {
		t.Fatal(err)
	}
}

func TestExchange_RejectsBeforeTouchingTheDatabase(t *testing.T) {
	cases := map[string][2]trade.Side{
		"same player":     {{CharacterID: 1}, {CharacterID: 1}},
		"offline":         {{CharacterID: 1}, {CharacterID: 3}},
		"too much money":  {{CharacterID: 1, Money: 101}, {CharacterID: 2}},
		"foreign item":    {{CharacterID: 1, ItemIDs: []int64{20}, ItemMarks: marksOf(20)}, {CharacterID: 2}},
		"second side bad": {{CharacterID: 1, Money: 5, ItemIDs: []int64{10}, ItemMarks: marksOf(10)}, {CharacterID: 2, Gold: 6}},
	}
	for name, sides := range cases {
		t.Run(name, func(t *testing.T) {
			cache, a, b := newTradePair(t)
			store := &fakeTradeStore{}
			if _, err := NewTradeExchange(cache, store).Exchange(context.Background(), sides[0], sides[1]); err == nil {
				t.Fatal("trade was accepted")
			}
			if store.calls != 0 {
				t.Fatal("database was called")
			}
			assertWallet(t, a, 100, 10)
			assertWallet(t, b, 50, 5)
			if a.GetItem(10) == nil || b.GetItem(20) == nil {
				t.Fatal("an item was lost")
			}
		})
	}
}

func TestExchange_ParallelTradesOfOneItemSucceedOnce(t *testing.T) {
	cache, a, b := newTradePair(t)
	exchange := NewTradeExchange(cache, &fakeTradeStore{})
	var wg sync.WaitGroup
	results := make(chan error, 20)
	for i := 0; i < cap(results); i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, err := exchange.Exchange(context.Background(),
				trade.Side{CharacterID: 1, Money: 10, ItemIDs: []int64{10}, ItemMarks: marksOf(10)},
				trade.Side{CharacterID: 2})
			results <- err
		}()
	}
	wg.Wait()
	close(results)

	succeeded := 0
	for err := range results {
		if err == nil {
			succeeded++
		}
	}
	if succeeded != 1 {
		t.Fatalf("%d trades succeeded, want 1", succeeded)
	}
	assertWallet(t, a, 90, 10)
	assertWallet(t, b, 60, 5)
}

func TestExchange_RefusesAStackSplitAfterTheLock(t *testing.T) {
	cache, a, _ := newTradePair(t)
	a.Items[10].StackCount = 1
	store := &fakeTradeStore{}
	_, err := NewTradeExchange(cache, store).Exchange(context.Background(),
		trade.Side{CharacterID: 1, ItemIDs: []int64{10}, ItemMarks: marksOf(10)}, trade.Side{CharacterID: 2})
	if !errors.Is(err, errTradeItemChanged) || store.calls != 0 || a.GetItem(10) == nil {
		t.Fatalf("a changed stack was traded: %v", err)
	}
}

func TestExchange_MovesAPetOrGivesItBack(t *testing.T) {
	newPet := func(change func(*pet.Pet)) (*pet.Pet, trade.Side) {
		p := &pet.Pet{ID: 30, CharacterID: 1, Level: 5}
		side := trade.Side{CharacterID: 1, PetIDs: []int64{30}, PetMarks: map[int64]string{30: trade.PetMark(p)}}
		change(p)
		return p, side
	}
	cases := map[string]struct {
		change func(*pet.Pet)
		places int
		err    error
		moves  bool
	}{
		"moves":           {func(*pet.Pet) {}, 6, nil, true},
		"bound":           {func(p *pet.Pet) { p.SetBinded(true) }, 6, nil, false},
		"following":       {func(p *pet.Pet) { p.IsFollowing = true }, 6, nil, false},
		"changed":         {func(p *pet.Pet) { p.Level = 1 }, 6, nil, false},
		"no place":        {func(*pet.Pet) {}, 0, nil, false},
		"database refuse": {func(*pet.Pet) {}, 6, errDatabaseDown, false},
	}
	for name, one := range cases {
		t.Run(name, func(t *testing.T) {
			cache, a, b := newTradePair(t)
			p, side := newPet(one.change)
			a.Pets[30], b.Character.PetMaxNum = p, one.places
			outcome, err := NewTradeExchange(cache, &fakeTradeStore{err: one.err}).Exchange(context.Background(), side, trade.Side{CharacterID: 2})
			if one.moves != (err == nil) || one.moves != (a.GetPet(30) == nil) || one.moves != (b.GetPet(30) != nil) {
				t.Fatalf("err=%v, a has %v, b has %v", err, a.GetPet(30), b.GetPet(30))
			}
			if one.moves && (b.GetPet(30).CharacterID != 2 || len(outcome.PetMoves) != 1 || outcome.PetMoves[0].FromID != 1) {
				t.Fatalf("unexpected move %+v", outcome.PetMoves)
			}
		})
	}
}
