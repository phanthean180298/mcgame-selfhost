// Tests for Spend and for paying a grant: everything is taken once, and a refusal changes nothing.
package cache

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/pet"
)

func accept(context.Context, grant.Taken) error { return nil }

func restingPet(id int64) *pet.Pet {
	return &pet.Pet{ID: id, CharacterID: 1, Level: 5, Property: map[string]interface{}{"state": float64(pet.PetStateRest)}}
}

func TestSpend_ManyAtOnceTakeTheItemOnce(t *testing.T) {
	cache, data := newGrantPlayer(t, 1)
	spend := grant.Spend{CharacterID: 1, ItemID: 10, Money: 30}
	var paid atomic.Int64
	var wait sync.WaitGroup
	for range 50 {
		wait.Go(func() {
			taken, err := cache.Spend(context.Background(), spend, accept)
			if err == nil && taken.Item.ID == 10 && taken.Money == 70 {
				paid.Add(1)
			} else if !errors.Is(err, grant.ErrItemChanged) {
				t.Errorf("error = %v", err)
			}
		})
	}
	wait.Wait()
	if paid.Load() != 1 || data.GetItem(10) != nil {
		t.Fatalf("paid %d, item %v", paid.Load(), data.GetItem(10))
	}
	assertWallet(t, data, 70, 10)
}

func TestSpend_NeverBelowZero(t *testing.T) {
	cache, data := newGrantPlayer(t, 1)
	var paid atomic.Int64
	var wait sync.WaitGroup
	for range 50 {
		wait.Go(func() {
			if _, err := cache.Spend(context.Background(), grant.Spend{CharacterID: 1, Gold: 3}, accept); err == nil {
				paid.Add(1)
			}
		})
	}
	wait.Wait()
	if paid.Load() != 3 {
		t.Fatalf("paid %d times", paid.Load())
	}
	assertWallet(t, data, 100, 1)
}

func TestSpend_RefusedChangesNothing(t *testing.T) {
	refused := errors.New("refused")
	good := grant.Spend{CharacterID: 1, ItemID: 10, PetID: 20, Money: 5, Gold: 5}
	cases := map[string]struct {
		change  func(*grant.Spend)
		prepare func(*PlayerData)
		want    error
	}{
		"database refuses": {want: refused},
		"unknown item":     {change: func(s *grant.Spend) { s.ItemID = 11 }, want: grant.ErrItemChanged},
		"bound item":       {prepare: func(p *PlayerData) { p.Items[10].IsBound = true }, want: grant.ErrItemBound},
		"worn item":        {prepare: func(p *PlayerData) { p.Items[10].SlotType = item.SlotTypeEquipped }, want: grant.ErrItemChanged},
		"too expensive":    {change: func(s *grant.Spend) { s.Money = 101 }, want: grant.ErrTooPoor},
		"negative":         {change: func(s *grant.Spend) { s.Gold = -5 }, want: grant.ErrInvalid},
		"offline":          {change: func(s *grant.Spend) { s.CharacterID = 9 }, want: grant.ErrOffline},
		"pet at work":      {prepare: func(p *PlayerData) { p.Pets[20].IsFollowing = true }, want: grant.Refusal("Hãy cho pet nghỉ trước khi giao dịch.")},
		"unknown pet":      {change: func(s *grant.Spend) { s.PetID = 21 }, want: grant.Refusal("Không tìm thấy pet này.")},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			cache, data := newGrantPlayer(t, 1)
			data.Pets[20] = restingPet(20)
			spend := good
			if tc.change != nil {
				tc.change(&spend)
			}
			if tc.prepare != nil {
				tc.prepare(data)
			}
			if _, err := cache.Spend(context.Background(), spend, func(context.Context, grant.Taken) error { return refused }); !errors.Is(err, tc.want) {
				t.Fatalf("error = %v, want %v", err, tc.want)
			}
			if data.GetItem(10) == nil || data.GetPet(20) == nil {
				t.Fatal("something is gone")
			}
			assertWallet(t, data, 100, 10)
		})
	}
}

func TestGrant_PaysFirstAndGivesAPet(t *testing.T) {
	cache, data := newGrantPlayer(t, 1)
	data.Character.PetMaxNum = 1
	refused := errors.New("refused")
	assets := grant.Assets{CharacterID: 1, Money: 5, Pet: restingPet(20), CostMoney: 40, CostGold: 10}
	store := func(answer error) grant.StoreFunc {
		return func(context.Context, []*item.Item) error { assertWallet(t, data, 60, 0); return answer }
	}
	if _, err := cache.Grant(context.Background(), assets, store(refused)); !errors.Is(err, refused) {
		t.Fatalf("got %v", err)
	}
	assertWallet(t, data, 100, 10)
	outcome, err := cache.Grant(context.Background(), assets, store(nil))
	if err != nil || outcome.Pet == nil || outcome.Pet.CharacterID != 1 || outcome.Money != 65 || outcome.Gold != 0 {
		t.Fatalf("outcome %+v, %v", outcome, err)
	}
	assertWallet(t, data, 65, 0)
	if _, err := cache.Grant(context.Background(), grant.Assets{CharacterID: 1, Pet: restingPet(21)}, store(nil)); !errors.Is(err, grant.ErrPetsFull) {
		t.Fatalf("a second pet: %v", err)
	}
	if _, err := cache.Grant(context.Background(), grant.Assets{CharacterID: 1, Money: 50, CostMoney: 66}, store(nil)); !errors.Is(err, grant.ErrTooPoor) {
		t.Fatalf("paid with what the grant gives: %v", err)
	}
	assertWallet(t, data, 65, 0)
}

func TestSpend_TakesAPartOfAStackAndAddsPoints(t *testing.T) {
	cache, data := newGrantPlayer(t, 1)
	data.Items[10].StackCount = 50
	data.Items[10].IsBound = true
	spend := grant.Spend{CharacterID: 1, ItemID: 10, ItemCount: 1, BoundToo: true, PointType: character.CurrencyDonateContrib, Points: 7}
	var wait sync.WaitGroup
	var paid atomic.Int64
	for range 60 {
		wait.Go(func() {
			if _, err := cache.Spend(context.Background(), spend, accept); err == nil {
				paid.Add(1)
			} else if !errors.Is(err, grant.ErrItemChanged) {
				t.Errorf("error = %v", err)
			}
		})
	}
	wait.Wait()
	if paid.Load() != 50 || data.GetItem(10) != nil || data.Character.DonateContrib != 350 {
		t.Fatalf("paid %d, item %v, points %d", paid.Load(), data.GetItem(10), data.Character.DonateContrib)
	}
}

func TestSpend_RefusedPartLeavesTheStack(t *testing.T) {
	refused := errors.New("refused")
	cache, data := newGrantPlayer(t, 1)
	data.Items[10].StackCount = 5
	spend := grant.Spend{CharacterID: 1, ItemID: 10, ItemCount: 2, PointType: character.CurrencyDonateContrib, Points: 7}
	if _, err := cache.Spend(context.Background(), spend, func(context.Context, grant.Taken) error { return refused }); !errors.Is(err, refused) {
		t.Fatalf("error = %v", err)
	}
	spend.ItemCount = 6
	if _, err := cache.Spend(context.Background(), spend, accept); !errors.Is(err, grant.ErrItemChanged) {
		t.Fatalf("error = %v", err)
	}
	spend.ItemCount, spend.PointType = 1, -4
	if _, err := cache.Spend(context.Background(), spend, accept); !errors.Is(err, grant.ErrInvalid) {
		t.Fatalf("error = %v", err)
	}
	if left := data.GetItem(10); left == nil || left.StackCount != 5 || data.Character.DonateContrib != 0 {
		t.Fatalf("left %+v, points %d", left, data.Character.DonateContrib)
	}
}

func TestSpend_SilverComesOnlyWithTheItemAndOnce(t *testing.T) {
	cache, data := newGrantPlayer(t, 1)
	spend := grant.Spend{CharacterID: 1, ItemID: 10, ItemCount: 1, BoundToo: true, EarnMoney: 50}
	if _, err := cache.Spend(context.Background(), spend, func(context.Context, grant.Taken) error { return errors.New("db") }); err == nil || data.GetItem(10) == nil {
		t.Fatalf("a refusal took the item: %v", err)
	}
	assertWallet(t, data, 100, 10)
	var paid atomic.Int64
	var wait sync.WaitGroup
	for range 50 {
		wait.Go(func() {
			if _, err := cache.Spend(context.Background(), spend, accept); err == nil {
				paid.Add(1)
			}
		})
	}
	wait.Wait()
	if paid.Load() != 1 || data.GetItem(10) != nil {
		t.Fatalf("paid %d times", paid.Load())
	}
	assertWallet(t, data, 150, 10)
	spend.EarnMoney = -1
	if _, err := cache.Spend(context.Background(), spend, accept); !errors.Is(err, grant.ErrInvalid) {
		t.Fatalf("negative silver: %v", err)
	}
}
