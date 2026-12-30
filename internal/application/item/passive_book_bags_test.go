// The bags with a random skill book of pets, as Phan asked on 30 December 2026: what is in them, how often each book is
// drawn, that bag and book stay unlocked, and what the shops of the two pet arenas ask for them.
package item

import (
	"context"
	"math"
	"os"
	"regexp"
	"slices"
	"testing"

	"go.uber.org/zap"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
)

const (
	classicBookBag = 1000031
	passiveMidBag  = 1000032
	passiveHighBag = 1000033
	bagOpenings    = 40000
	highBookShare  = 0.30
)

var (
	classicBooks = []int{2876, 2877, 2878, 2879, 2701}
	passiveMid   = []int{1386, 1387, 1388, 1389, 1390, 1391, 1392, 1393, 1394, 1395, 1396}
	passiveHigh  = []int{2574, 2575, 2576, 2577, 2578, 2579, 2580, 2581, 2582, 2583, 2584}
	bookBags     = map[int][]int{classicBookBag: classicBooks, passiveMidBag: passiveMid, passiveHighBag: slices.Concat(passiveMid, passiveHigh)}
)

func TestPassiveBookBagsDrawTheBooksByTheirSharesAndKeepTheLock(t *testing.T) {
	manager, bags := seededBags(t)
	for bag, books := range bookBags {
		if len(bags[bag]) != len(books) {
			t.Fatalf("bag %d holds %d rows, want %d", bag, len(bags[bag]), len(books))
		}
		drawn := map[int]int{}
		handler := &awardEffectHandler{itemService: NewService(newItemServiceTestRepo(), zap.NewNop()), gameData: manager}
		for range bagOpenings {
			for _, award := range handler.resolveAwards(bag, bags[bag]) {
				drawn[award.AwardID]++
			}
		}
		total := 0
		for _, book := range books {
			total += drawn[book]
			share := 1 / float64(len(books))
			if bag == passiveHighBag {
				share = (1 - highBookShare) / float64(len(passiveMid))
				if slices.Contains(passiveHigh, book) {
					share = highBookShare / float64(len(passiveHigh))
				}
			}
			if got := float64(drawn[book]) / bagOpenings; math.Abs(got-share) > share/4 {
				t.Errorf("bag %d gave book %d in %.4f of its openings, want %.4f", bag, book, got, share)
			}
		}
		if total != bagOpenings {
			t.Errorf("bag %d gave %d of its books in %d openings", bag, total, bagOpenings)
		}
		if bag == passiveHighBag {
			high := 0
			for _, book := range passiveHigh {
				high += drawn[book]
			}
			if got := float64(high) / bagOpenings; math.Abs(got-highBookShare) > 0.02 {
				t.Errorf("high books in %.3f of the openings, want %.2f", got, highBookShare)
			}
		}
		for _, locked := range []bool{false, true} {
			result, _ := openSeeded(t, manager, bag, locked)
			if result.GiftBox != nil || len(result.GrantedItems) != 1 {
				t.Fatalf("bag %d: %+v", bag, result)
			}
			won := result.GrantedItems[0]
			if !slices.Contains(books, won.TemplateID) || won.Count != 1 || won.Item.IsBound != locked {
				t.Errorf("bag %d locked %v gave %+v", bag, locked, won.Item)
			}
		}
	}
}

func TestPassiveBookBagsOpenFromTheBag(t *testing.T) {
	manager, _ := seededBags(t)
	for bag := range bookBags {
		tpl := statedTpl(bag)
		tpl.Type = toField(tpl.Type, 550)
		loadItemTemplate(t, manager, *tpl)
		svc := NewService(newItemServiceTestRepo(), zap.NewNop())
		svc.SetGameDataManager(manager)
		result, err := (&questItemEffectHandler{service: svc, awardHandler: &awardEffectHandler{itemService: svc, gameData: manager}}).Apply(context.Background(), nil, &character.Character{ID: 1}, &domainitem.Item{}, tpl)
		if err != nil || len(result.GrantedItems) != 1 || !result.ConsumeItem {
			t.Errorf("bag %d: %+v, %v", bag, result, err)
		}
	}
}

func TestPassiveBookBagsAreUnlockedGoodsOfThePetArenas(t *testing.T) {
	templates, err := os.ReadFile(seedFolder + "data_tbl_item_template.sql")
	if err != nil {
		t.Fatal(err)
	}
	unlocked := regexp.MustCompile(`(?m)^\t\((1000031|1000032|1000033), 0, .* 99999, -1, 1, 550, 1\)[,;]$`)
	if found := unlocked.FindAll(templates, -1); len(found) != len(bookBags) {
		t.Errorf("%d of %d bags are unlocked, stack and can be traded", len(found), len(bookBags))
	}
	slots, err := os.ReadFile(seedFolder + "data_tbl_shop_slot.sql")
	if err != nil {
		t.Fatal(err)
	}
	place := regexp.MustCompile(`(?m)^\t\(\d+, -1, 0, 0, (100003[123]), 0, (\d+), 0, (\d+), 0, .*, 0, (\d+), 0, 29\)[,;]$`)
	got := []string{}
	for _, found := range place.FindAllStringSubmatch(string(slots), -1) {
		got = append(got, found[1]+" "+found[2]+" of "+found[3]+" in "+found[4])
	}
	want := []string{"1000031 10000 of 19 in 98", "1000031 10000 of 245 in 136", "1000032 10000 of 245 in 136", "1000033 15000 of 245 in 136"}
	if !slices.Equal(got, want) {
		t.Errorf("places %v, want %v", got, want)
	}
}
