// Open-sourced by BaoLT

package soul

import (
	"context"
	"math/rand"
	"testing"
	"time"

	domainchar "mcgame-server/internal/domain/character"
)

const vipOne = 1

func vipCharacter(points, gold int64, vip int) *domainchar.Character {
	c := &domainchar.Character{ID: 1, Level: 80, SoulPoints: points, Gold: gold}
	if vip > 0 {
		until := time.Now().Add(time.Hour)
		c.VIPType, c.VIPExpiresAt = vip, &until
	}
	return c
}

func light(t *testing.T, svc *Service, index int) {
	t.Helper()
	state, _ := svc.loadCharState(context.Background(), 1)
	state.CrystalSid = crystalPersistSid(index)
	if err := svc.saveCharState(context.Background(), 1, state); err != nil {
		t.Fatalf("saveCharState: %v", err)
	}
}

func TestPrey_SpendsPointsAndStoresGem(t *testing.T) {
	svc, repo := newAcquireService(t, vipCharacter(100000, 0, 0))
	light(t, svc, 3)
	res, err := svc.Prey(context.Background(), 1, 3, PreyOnce, rand.New(rand.NewSource(1)))
	if err != nil {
		t.Fatalf("Prey: %v", err)
	}
	if repo.chars[1].SoulPoints != 93000 || res.SpentPoint != 7000 {
		t.Fatalf("points = %d spent = %d", repo.chars[1].SoulPoints, res.SpentPoint)
	}
	state, _ := svc.loadCharState(context.Background(), 1)
	if state.TempBag[1] != 21 || res.Draws[0]["ii"].(int) != 21 {
		t.Fatalf("bag = %+v draws = %+v, want gem 21", state.TempBag, res.Draws)
	}
	if litCrystal(state) != res.NewIndex || (res.NewIndex != 1 && res.NewIndex != 4) {
		t.Fatalf("lit crystal %d, reported %d", litCrystal(state), res.NewIndex)
	}
}

func TestPrey_Refusals(t *testing.T) {
	low := vipCharacter(100000, 1000, 0)
	low.Level = 79
	cases := map[string]struct {
		char  *domainchar.Character
		index int
		mode  PreyMode
		want  error
	}{
		"level":          {low, 1, PreyOnce, ErrLevelTooLow},
		"dark crystal":   {vipCharacter(100000, 0, 0), 5, PreyOnce, ErrCrystalNotLit},
		"no crystal":     {vipCharacter(100000, 0, 0), 9, PreyOnce, ErrInvalidCrystal},
		"no points":      {vipCharacter(100, 0, 0), 1, PreyOnce, ErrInsufficientPoint},
		"fast, no vip":   {vipCharacter(100000, 0, 0), 1, PreyFast, ErrVIPRequired},
		"gold, no vip":   {vipCharacter(0, 1000, 0), 5, PreyPremium, ErrVIPRequired},
		"premium, broke": {vipCharacter(0, 199, vipOne), 5, PreyPremium, ErrInsufficientGold},
	}
	for name, tc := range cases {
		svc, repo := newAcquireService(t, tc.char)
		before := *tc.char
		if _, err := svc.Prey(context.Background(), 1, tc.index, tc.mode, nil); err != tc.want {
			t.Errorf("%s: got %v, want %v", name, err, tc.want)
		}
		if repo.chars[1].Gold != before.Gold || repo.chars[1].SoulPoints != before.SoulPoints {
			t.Errorf("%s: a refusal must not spend anything", name)
		}
	}
}

func TestPrey_PremiumCostsGoldAndKeepsCrystal(t *testing.T) {
	svc, repo := newAcquireService(t, vipCharacter(50, 1000, vipOne))
	light(t, svc, 3)
	res, err := svc.Prey(context.Background(), 1, 5, PreyPremium, nil)
	if err != nil {
		t.Fatalf("Prey: %v", err)
	}
	if repo.chars[1].Gold != 800 || repo.chars[1].SoulPoints != 50 {
		t.Fatalf("gold = %d points = %d, want 800 and 50", repo.chars[1].Gold, repo.chars[1].SoulPoints)
	}
	if res.NewIndex != 3 || res.Draws[0]["ii"].(int) != 42 {
		t.Fatalf("result = %+v, want crystal 3 and the top color gem", res)
	}
}

func TestPrey_FastRunStopsAtFullBag(t *testing.T) {
	svc, _ := newAcquireService(t, vipCharacter(10_000_000, 0, vipOne))
	res, err := svc.Prey(context.Background(), 1, 1, PreyFast, rand.New(rand.NewSource(3)))
	if err != nil || len(res.Draws) != maxTempSoulSlots {
		t.Fatalf("draws = %d err = %v, want %d", len(res.Draws), err, maxTempSoulSlots)
	}
	if _, err := svc.Prey(context.Background(), 1, 1, PreyOnce, nil); err != ErrTempBagFull {
		t.Fatalf("want ErrTempBagFull, got %v", err)
	}
}

func TestFastDissolve_OnlyBelowChosenColor(t *testing.T) {
	ctx := context.Background()
	svc, repo := newAcquireService(t, vipCharacter(0, 0, vipOne))
	fillTempBag(t, svc, 1, 11, 21, 42)
	if _, err := svc.TransformAllExpInPanel(ctx, 1, 3); err != ErrVIPRequired {
		t.Fatalf("blue needs VIP 5, got %v", err)
	}
	if _, err := svc.TransformAllExpInPanel(ctx, 1, 2); err != nil {
		t.Fatalf("TransformAllExpInPanel: %v", err)
	}
	state, _ := svc.loadCharState(ctx, 1)
	if len(state.TempBag) != 2 || state.TempBag[3] != 21 || state.TempBag[4] != 42 {
		t.Fatalf("left in bag = %+v, want gems 21 and 42", state.TempBag)
	}
	if repo.chars[1].SoulChip != 3 {
		t.Fatalf("chips = %d, want 3", repo.chars[1].SoulChip)
	}
}
