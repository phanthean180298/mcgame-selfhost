// Tests for OpenPetPlaces: places and payment change together or not at all, and the same request counts once.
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
)

const placeBook = 326

func newPlacePlayer(t *testing.T) (*PlayerCache, *PlayerData) {
	t.Helper()
	cache, charRepo, itemRepo, _, _, _ := newTestPlayerCache(t)
	charRepo.characters[1] = &character.Character{ID: 1, Gold: 100, GoldBind: 60, BagSlotNum: 1, PetMaxNum: 6, PetSlots: 6}
	book := func(id int64, place item.SlotType, index, count int, bound bool) {
		itemRepo.items[id] = &item.Item{ID: id, CharacterID: 1, TemplateID: placeBook, ItemType: item.ItemTypeConsumable, SlotType: place, SlotIndex: index, StackCount: count, IsBound: bound}
	}
	book(10, item.SlotTypeBag, 0, 3, false)
	book(11, item.SlotTypeBag, 1, 2, true)
	book(12, item.SlotTypeBank, 0, 9, false)
	data, err := cache.LoadPlayer(context.Background(), 1)
	if err != nil {
		t.Fatal(err)
	}
	return cache, data
}

func placesTo(to, books int, cost int64, free bool) grant.PetPlaces {
	return grant.PetPlaces{CharacterID: 1, From: 6, To: to, Most: 720, Books: books, BookID: placeBook, Cost: cost, FreeGold: free}
}

func TestOpenPetPlaces_BooksOfTheBagFirst(t *testing.T) {
	cache, data := newPlacePlayer(t)
	if count, err := cache.CountInBag(1, placeBook); err != nil || count != 5 {
		t.Fatalf("count %d, %v", count, err)
	}
	opened, err := cache.OpenPetPlaces(context.Background(), placesTo(10, 4, 0, false))
	if err != nil {
		t.Fatal(err)
	}
	if data.Character.PetMaxNum != 10 || data.Character.PetSlots != 10 || opened.Places != 10 {
		t.Fatalf("places %d", data.Character.PetMaxNum)
	}
	if data.GetItem(11) != nil || data.GetItem(10).StackCount != 1 || data.GetItem(12).StackCount != 9 {
		t.Fatal("the bound pile goes first, the bank keeps its books")
	}
	if data.Character.Gold != 100 || data.Character.GoldBind != 60 || !data.assetsChanged() {
		t.Fatal("wallet changed, or nothing waits for the save")
	}
}

func TestOpenPetPlaces_GoldPaysTheRest(t *testing.T) {
	for name, free := range map[string]bool{"bound": false, "free": true} {
		t.Run(name, func(t *testing.T) {
			cache, data := newPlacePlayer(t)
			opened, err := cache.OpenPetPlaces(context.Background(), placesTo(12, 5, 20, free))
			if err != nil {
				t.Fatal(err)
			}
			gold, bound := int64(100), int64(40)
			if free {
				gold, bound = 80, 60
			}
			if data.Character.Gold != gold || data.Character.GoldBind != bound || data.Character.PetMaxNum != 12 || len(opened.Piles) != 2 {
				t.Fatalf("gold %d, bound %d, %+v", data.Character.Gold, data.Character.GoldBind, opened)
			}
		})
	}
}

func TestOpenPetPlaces_SameRequestCountsOnce(t *testing.T) {
	cache, data := newPlacePlayer(t)
	var opened atomic.Int64
	var wait sync.WaitGroup
	for range 50 {
		wait.Go(func() {
			_, err := cache.OpenPetPlaces(context.Background(), placesTo(12, 5, 20, true))
			if err == nil {
				opened.Add(1)
			} else if !errors.Is(err, grant.ErrPlacesChanged) {
				t.Errorf("error = %v", err)
			}
		})
	}
	wait.Wait()
	if opened.Load() != 1 || data.Character.Gold != 80 || data.Character.PetMaxNum != 12 {
		t.Fatalf("opened %d times, gold %d, places %d", opened.Load(), data.Character.Gold, data.Character.PetMaxNum)
	}
}

func TestOpenPetPlaces_RefusedChangesNothing(t *testing.T) {
	cases := map[string]struct {
		want grant.PetPlaces
		err  error
	}{
		"too poor":        {placesTo(15, 5, 80, false), grant.ErrTooPoor},
		"other books":     {placesTo(12, 4, 40, true), grant.ErrPlacesChanged},
		"other place":     {grant.PetPlaces{CharacterID: 1, From: 7, To: 12, Most: 720, Books: 5, BookID: placeBook}, grant.ErrPlacesChanged},
		"nothing to open": {placesTo(6, 0, 0, true), grant.ErrInvalid},
		"past the end":    {placesTo(721, 5, 14200, true), grant.ErrInvalid},
		"negative cost":   {placesTo(12, 5, -20, true), grant.ErrInvalid},
		"free of charge":  {placesTo(12, 5, 0, true), grant.ErrInvalid},
		"not in the game": {grant.PetPlaces{CharacterID: 9, From: 6, To: 7, Most: 720, Cost: 20}, grant.ErrOffline},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			cache, data := newPlacePlayer(t)
			if _, err := cache.OpenPetPlaces(context.Background(), tc.want); !errors.Is(err, tc.err) {
				t.Fatalf("error = %v, want %v", err, tc.err)
			}
			char := data.Character
			if char.PetMaxNum != 6 || char.Gold != 100 || char.GoldBind != 60 || data.GetItem(10).StackCount != 3 || data.GetItem(11).StackCount != 2 || data.assetsChanged() {
				t.Fatalf("something changed: %+v", char)
			}
		})
	}
}
