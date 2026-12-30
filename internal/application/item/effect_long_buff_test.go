// Food, experience books and expansion books: the right buff and length, the place limits, and an item
// that stays when it cannot be used.
package item

import (
	"context"
	"testing"
	"time"

	appbuff "mcgame-server/internal/application/buff"
	domainbuff "mcgame-server/internal/domain/buff"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

type refusingBuffs struct{}

func (refusingBuffs) AddOrRefresh(context.Context, int64, appbuff.AddRequest) (*domainbuff.Buff, error) {
	return nil, appbuff.ErrBuffOtherLength
}

func TestFoodAndExpBooksStartTheirBuff(t *testing.T) {
	cases := []struct {
		item, kind, buff, battles int
		length                    time.Duration
	}{
		{105, 502, 268, 5, 0}, {5000, 502, 70001, 5, 0}, {1519, 502, 883, 0, 15 * time.Minute},
		{2417, 502, 1693, 0, 30 * time.Minute}, {374, 502, 327, 0, time.Hour}, {379, 502, 292, 0, 3 * time.Hour},
		{2051, 502, 1381, 0, 6 * time.Hour}, {1856, 502, appbuff.ExpFourfold, 0, time.Hour},
		{369, 500, appbuff.ExpHalfMore, 0, 12 * time.Hour}, {1141, 500, appbuff.ExpTriple, 0, 3 * time.Hour},
		{2274, 500, appbuff.PetExpTriple, 0, time.Hour},
		{1857, 500, appbuff.EncounterInPlace, 0, time.Hour}, {1000001, 500, appbuff.EncounterInPlace, 0, 12 * time.Hour},
		{1000002, 500, appbuff.FullEncounter, 0, 3 * time.Hour}, {1000003, 500, appbuff.FullEncounter, 0, 6 * time.Hour},
		{1000004, 500, appbuff.FullEncounter, 0, 12 * time.Hour}, {1000005, 500, appbuff.SureEncounter, 0, 3 * time.Hour},
		{1000006, 500, appbuff.SureEncounter, 0, 6 * time.Hour}, {1000007, 500, appbuff.SureEncounter, 0, 12 * time.Hour},
		{1000008, 502, 287, 0, 3 * time.Hour}, {1000009, 502, 287, 0, 6 * time.Hour}, {1000010, 502, 287, 0, 12 * time.Hour},
		{1000011, 502, 288, 0, 3 * time.Hour}, {1000012, 502, 288, 0, 6 * time.Hour}, {1000013, 502, 288, 0, 12 * time.Hour},
		{1000014, 502, 294, 0, 3 * time.Hour}, {1000015, 502, 294, 0, 6 * time.Hour}, {1000016, 502, 294, 0, 12 * time.Hour},
		{1000017, 502, 1404, 0, 3 * time.Hour}, {1000018, 502, 1404, 0, 6 * time.Hour}, {1000019, 502, 1404, 0, 12 * time.Hour},
		{1000020, 502, 292, 0, 6 * time.Hour}, {1000021, 502, 292, 0, 12 * time.Hour}, {1000022, 502, 272, 0, 3 * time.Hour},
		{1000023, 502, 272, 0, 6 * time.Hour}, {1000024, 502, 272, 0, 12 * time.Hour}, {1000025, 502, 327, 0, 3 * time.Hour},
		{1000026, 502, 327, 0, 6 * time.Hour}, {1000027, 502, 327, 0, 12 * time.Hour}, {1000028, 502, 329, 0, 3 * time.Hour},
		{1000029, 502, 329, 0, 6 * time.Hour}, {1000030, 502, 329, 0, 12 * time.Hour},
	}
	for _, c := range cases {
		service, repo := unfinishedItemsService(t, models.ItemTemplateTemplate{ID: int64(c.item), Type: float64(c.kind), UseType: 1})
		buffs := &awardEffectTestBuffService{}
		service.SetBuffService(buffs)
		it := bagStack(t, repo, c.item, 2)
		if _, _, err := service.UseItem(context.Background(), &domainchar.Character{ID: 1, Level: 100}, it.ID, &UseContext{}); err != nil {
			t.Fatalf("item %d: %v", c.item, err)
		}
		if stackLeft(repo, it.ID) != 1 || len(buffs.requests) != 1 {
			t.Fatalf("item %d: left %d, buffs %d", c.item, stackLeft(repo, it.ID), len(buffs.requests))
		}
		got := buffs.requests[0]
		battles := 0
		if got.BattlesLeft != nil {
			battles = *got.BattlesLeft
		}
		if got.BuffID != c.buff || battles != c.battles || got.Duration != c.length || !got.Extend {
			t.Errorf("item %d: request = %+v", c.item, got)
		}
	}
}

func TestFoodStaysWhenItsBuffIsRefused(t *testing.T) {
	service, repo := unfinishedItemsService(t, models.ItemTemplateTemplate{ID: 378, Type: 502, UseType: 1})
	service.SetBuffService(refusingBuffs{})
	it := bagStack(t, repo, 378, 1)
	_, _, err := service.UseItem(context.Background(), &domainchar.Character{ID: 1, Level: 100}, it.ID, &UseContext{})
	if !pkgerrors.Is(err, pkgerrors.ErrCannotStack) || stackLeft(repo, it.ID) != 1 {
		t.Fatalf("error = %v, left = %d", err, stackLeft(repo, it.ID))
	}
}

func TestExpansionBooksStopAtTheirLimit(t *testing.T) {
	cases := []struct {
		book, most int
		places     func(*domainchar.Character) int
	}{
		{bankPageBook, 20, func(c *domainchar.Character) int { return c.BankSlotNum }},
		{bagPageBook, 20, func(c *domainchar.Character) int { return c.BagSlotNum }},
		{petPlaceBook, 720, func(c *domainchar.Character) int { return c.PetMaxNum }},
	}
	for _, c := range cases {
		service, repo := unfinishedItemsService(t, models.ItemTemplateTemplate{ID: int64(c.book), Type: 500, UseType: 1})
		it := bagStack(t, repo, c.book, 800)
		char := &domainchar.Character{ID: 1, Level: 100}
		char.NormalizeSlotFields()
		first := c.places(char)
		var err error
		uses := 0
		for ; err == nil && uses < 800; uses++ {
			_, _, err = service.UseItem(context.Background(), char, it.ID, &UseContext{})
		}
		if !pkgerrors.Is(err, pkgerrors.ErrCannotStack) || c.places(char) != c.most {
			t.Fatalf("book %d: error = %v, places = %d, want %d", c.book, err, c.places(char), c.most)
		}
		if spent := 800 - stackLeft(repo, it.ID); spent != c.most-first {
			t.Errorf("book %d: spent %d, want %d", c.book, spent, c.most-first)
		}
	}
}
