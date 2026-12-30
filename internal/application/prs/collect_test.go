// Open-sourced by BaoLT

package prs

import (
	"context"
	"encoding/json"
	"errors"
	"math/rand"
	"testing"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/rewardbook"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func newCollectService(t *testing.T, char *domainchar.Character) (*Service, *fakeCharRepo) {
	t.Helper()
	mgr := gamedata.NewManager(nil, zap.NewNop())
	raw := make([]json.RawMessage, 0, 10)
	for id := 1; id <= 10; id++ {
		raw = append(raw, json.RawMessage(
			`{"id":`+itoa(id)+`,"cost_crystal":`+itoa(id*200)+`,"show_id":`+itoa(id)+`}`))
	}
	if err := mgr.GetCache().LoadTable(models.TablePrsChip, raw); err != nil {
		t.Fatalf("LoadTable: %v", err)
	}
	charRepo := &fakeCharRepo{chars: map[int64]*domainchar.Character{}}
	if char != nil {
		charRepo.chars[char.ID] = char
	}
	svc := NewService(newFakeRepo(), charRepo, mgr, zap.NewNop())
	svc.SetRandSource(rand.NewSource(42))
	svc.SetNowFunc(func() time.Time { return time.Date(2026, 6, 15, 10, 0, 0, 0, time.UTC) })
	return svc, charRepo
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	neg := n < 0
	if neg {
		n = -n
	}
	buf := [20]byte{}
	i := len(buf)
	for n > 0 {
		i--
		buf[i] = byte('0' + n%10)
		n /= 10
	}
	if neg {
		i--
		buf[i] = '-'
	}
	return string(buf[i:])
}

func bagTotal(bag map[int]ChipSlot) int {
	total := 0
	for _, slot := range bag {
		total += slot.ChipNum
	}
	return total
}

func TestFreeCollect_SpendsDewThenFiveDailyOnes(t *testing.T) {
	svc, repo := newCollectService(t, &domainchar.Character{ID: 1, RealSoulWater: 2})
	ctx := context.Background()

	for i := 0; i < 2+freeCollectDailyLimit; i++ {
		before := repo.chars[1].RealSoulStone
		_, rewards, err := svc.FreeCollect(ctx, 1)
		if err != nil {
			t.Fatalf("FreeCollect %d: %v", i, err)
		}
		if gained := repo.chars[1].RealSoulStone - before; (gained == 60) == (len(rewards) == 1) {
			t.Fatalf("FreeCollect %d gave %d stones and %d fragments, want one of them", i, gained, len(rewards))
		}
	}
	if repo.chars[1].RealSoulWater != 0 {
		t.Fatalf("dew left = %d, want 0", repo.chars[1].RealSoulWater)
	}
	if _, _, err := svc.FreeCollect(ctx, 1); !errors.Is(err, ErrFreeCollectLimit) {
		t.Fatalf("over daily limit: want ErrFreeCollectLimit, got %v", err)
	}
}

func TestFreeCollect_ResetsNextDay(t *testing.T) {
	svc, _ := newCollectService(t, &domainchar.Character{ID: 1})
	ctx := context.Background()

	for i := 0; i < freeCollectDailyLimit; i++ {
		if _, _, err := svc.FreeCollect(ctx, 1); err != nil {
			t.Fatalf("seed draw %d: %v", i, err)
		}
	}
	if _, _, err := svc.FreeCollect(ctx, 1); !errors.Is(err, ErrFreeCollectLimit) {
		t.Fatalf("want limit hit, got %v", err)
	}

	svc.SetNowFunc(func() time.Time { return time.Date(2026, 6, 16, 0, 5, 0, 0, time.UTC) })
	state, _, err := svc.FreeCollect(ctx, 1)
	if err != nil {
		t.Fatalf("next-day FreeCollect: %v", err)
	}
	if state.FreeCollectN != 1 {
		t.Fatalf("next-day counter = %d, want 1 (reset)", state.FreeCollectN)
	}
	if state.FreeCollectDay != "2026-06-16" {
		t.Fatalf("day = %q, want 2026-06-16", state.FreeCollectDay)
	}
}

func TestFreeCollect_GatePersistsButNotInLoginWire(t *testing.T) {
	svc, _ := newCollectService(t, &domainchar.Character{ID: 1})
	ctx := context.Background()
	if _, _, err := svc.FreeCollect(ctx, 1); err != nil {
		t.Fatalf("FreeCollect: %v", err)
	}

	state, _ := svc.loadState(ctx, 1)
	if state.FreeCollectDay != "2026-06-15" || state.FreeCollectN != 1 {
		t.Fatalf("gate not persisted: day=%q n=%d", state.FreeCollectDay, state.FreeCollectN)
	}

	if _, ok := state.toWire()["freeCollect"]; ok {
		t.Fatalf("freeCollect must NOT appear in the client wire object")
	}
	if _, ok := state.toPersist()["freeCollect"]; !ok {
		t.Fatalf("freeCollect must persist in the stored object")
	}
}

func TestGoldCollect_GivesAFragmentOrCrystals(t *testing.T) {
	char := &domainchar.Character{ID: 1, Gold: 100 * goldCollectCost}
	svc, repo := newCollectService(t, char)
	fragments := 0
	for i := 0; i < 100; i++ {
		_, rewards, err := svc.GoldCollect(context.Background(), 1)
		if err != nil {
			t.Fatalf("GoldCollect: %v", err)
		}
		fragments += len(rewards)
	}
	if repo.chars[1].Gold != 0 {
		t.Fatalf("gold = %d, want 0", repo.chars[1].Gold)
	}
	if fragments == 0 || fragments == 100 {
		t.Fatalf("fragments = %d of 100, want some and not all", fragments)
	}
	if want := (100 - fragments) * 60; repo.chars[1].RealSoulCrystal != want {
		t.Fatalf("crystals = %d, want %d", repo.chars[1].RealSoulCrystal, want)
	}
}

func TestGoldCollectSix_AlwaysHoldsAFragment(t *testing.T) {
	const rounds = 30
	char := &domainchar.Character{ID: 1, Gold: rounds * goldCollectThreeCost}
	svc, repo := newCollectService(t, char)
	for i := 0; i < rounds; i++ {
		before := repo.chars[1].RealSoulCrystal
		_, rewards, err := svc.GoldCollectThree(context.Background(), 1)
		if err != nil {
			t.Fatalf("GoldCollectThree: %v", err)
		}
		fragments := 0
		for _, r := range rewards {
			fragments += r.Num
		}
		misses := (repo.chars[1].RealSoulCrystal - before) / 60
		if fragments < 1 || fragments+misses != goldCollectSixQty {
			t.Fatalf("round %d: %d fragments and %d misses, want six with a fragment", i, fragments, misses)
		}
	}
	if repo.chars[1].Gold != 0 {
		t.Fatalf("gold = %d, want 0", repo.chars[1].Gold)
	}
}

func TestGoldCollect_InsufficientGoldNoDeductNoChip(t *testing.T) {
	char := &domainchar.Character{ID: 1, Gold: 100}
	svc, charRepo := newCollectService(t, char)
	ctx := context.Background()

	if _, _, err := svc.GoldCollect(ctx, 1); !errors.Is(err, ErrInsufficientGold) {
		t.Fatalf("want ErrInsufficientGold, got %v", err)
	}
	if charRepo.chars[1].Gold != 100 {
		t.Fatalf("gold should be untouched, got %d", charRepo.chars[1].Gold)
	}
	state, _ := svc.loadState(ctx, 1)
	if bagTotal(state.ChipBag) != 0 {
		t.Fatalf("no chip should be granted on failure, bag=%d", bagTotal(state.ChipBag))
	}
}

func TestGoldCollect_DoesNotUseArenaPointForGold(t *testing.T) {
	char := &domainchar.Character{ID: 1, Gold: 1000, ArenaPoints: 7}
	svc, charRepo := newCollectService(t, char)
	if _, _, err := svc.GoldCollect(context.Background(), 1); err != nil {
		t.Fatalf("GoldCollect: %v", err)
	}
	if charRepo.chars[1].ArenaPoints != 7 {
		t.Fatalf("ArenaPoints must be untouched (gold!=arena), got %d", charRepo.chars[1].ArenaPoints)
	}
	if charRepo.chars[1].Gold != 1000-goldCollectCost {
		t.Fatalf("gold = %d, want %d", charRepo.chars[1].Gold, 1000-goldCollectCost)
	}
}

func TestSwap_ThreeDifferentFragmentsGiveOne(t *testing.T) {
	ctx := context.Background()
	place := func(ids, nums [3]int) *Service {
		svc, _ := newCollectService(t, &domainchar.Character{ID: 1})
		seed := defaultState()
		for i := range ids {
			if nums[i] > 0 {
				seed.ExcBag[i+1] = ChipSlot{ChipID: ids[i], ChipNum: nums[i]}
			}
		}
		_ = svc.saveState(ctx, 1, seed)
		return svc
	}

	state, _, err := place([3]int{3, 5, 7}, [3]int{2, 1, 4}).SwapChip(ctx, 1)
	if err != nil || bagTotal(state.ChipBag) != 1 || bagTotal(state.ExcBag) != 4 {
		t.Fatalf("one swap: state=%+v err=%v", state, err)
	}
	state, _, err = place([3]int{3, 5, 7}, [3]int{2, 3, 4}).SwapChipTimes(ctx, 1)
	if err != nil || bagTotal(state.ChipBag) != 2 || bagTotal(state.ExcBag) != 3 {
		t.Fatalf("quick swap: state=%+v err=%v", state, err)
	}
	for _, svc := range []*Service{place([3]int{3, 3, 7}, [3]int{1, 1, 1}), place([3]int{3, 5, 7}, [3]int{1, 1, 0})} {
		if _, _, err := svc.SwapChip(ctx, 1); !errors.Is(err, ErrNeedThreeChips) {
			t.Fatalf("want ErrNeedThreeChips, got %v", err)
		}
	}
}

func TestDrawChip_RespectsWeightMap(t *testing.T) {
	svc, _ := newCollectService(t, &domainchar.Character{ID: 1})
	t.Cleanup(func() { _ = chipOdds.Set(nil) })
	rows := make([]rewardbook.Row, len(chipOdds.Rows()))
	for at := range rows {
		rows[at] = rewardbook.Row{"weight": 0}
	}
	rows[3]["weight"] = 1
	if err := chipOdds.Set(rows); err != nil {
		t.Fatal(err)
	}

	for i := 0; i < 200; i++ {
		id, ok := svc.drawChip()
		if !ok {
			t.Fatalf("drawChip not ok")
		}
		if id != 4 {
			t.Fatalf("weight map pins id=4, drew %d", id)
		}
	}
}

func TestDrawChip_SkipsUnloadedAndWeightedDistribution(t *testing.T) {
	svc, _ := newCollectService(t, &domainchar.Character{ID: 1})
	t.Cleanup(func() { _ = chipOdds.Set(nil) })
	loaded := []json.RawMessage{json.RawMessage(`{"id":1,"cost_crystal":200,"show_id":1}`), json.RawMessage(`{"id":2,"cost_crystal":400,"show_id":2}`)}
	svc.gameData = gamedata.NewManager(nil, zap.NewNop())
	if err := svc.gameData.GetCache().LoadTable(models.TablePrsChip, loaded); err != nil {
		t.Fatal(err)
	}
	rows := make([]rewardbook.Row, len(chipOdds.Rows()))
	for at := range rows {
		rows[at] = rewardbook.Row{"weight": 0}
	}
	rows[0]["weight"], rows[1]["weight"], rows[2]["weight"] = 1, 3, 100
	if err := chipOdds.Set(rows); err != nil {
		t.Fatal(err)
	}

	counts := map[int]int{}
	const n = 20000
	for i := 0; i < n; i++ {
		id, ok := svc.drawChip()
		if !ok {
			t.Fatalf("drawChip not ok")
		}
		if id == 3 {
			t.Fatalf("id 3 is not loaded and must be skipped")
		}
		counts[id]++
	}
	if counts[1]+counts[2] != n {
		t.Fatalf("only loaded ids 1,2 expected, got %+v", counts)
	}
	ratio := float64(counts[2]) / float64(counts[1])
	if ratio < 2.4 || ratio > 3.6 {
		t.Fatalf("weight 3:1 ratio off: id2/id1 = %.2f (counts %+v)", ratio, counts)
	}
}

func TestCollect_NoChipPoolFails(t *testing.T) {
	mgr := gamedata.NewManager(nil, zap.NewNop())
	charRepo := &fakeCharRepo{chars: map[int64]*domainchar.Character{1: {ID: 1, Gold: 1000}}}
	svc := NewService(newFakeRepo(), charRepo, mgr, zap.NewNop())
	svc.SetRandSource(rand.NewSource(1))
	ctx := context.Background()

	if _, _, err := svc.FreeCollect(ctx, 1); !errors.Is(err, ErrNoChipPool) {
		t.Fatalf("free no-pool: want ErrNoChipPool, got %v", err)
	}
	if _, _, err := svc.GoldCollect(ctx, 1); !errors.Is(err, ErrNoChipPool) {
		t.Fatalf("gold no-pool: want ErrNoChipPool, got %v", err)
	}
	if charRepo.chars[1].Gold != 1000 {
		t.Fatalf("no-pool must not deduct gold, got %d", charRepo.chars[1].Gold)
	}
}

func TestGoldCollect_BagFullRollsBackNothingExtra(t *testing.T) {
	char := &domainchar.Character{ID: 1, Gold: 100000}
	svc, _ := newCollectService(t, char)
	ctx := context.Background()
	seed := defaultState()
	for pos := 1; pos <= maxChipBagSlots; pos++ {
		seed.ChipBag[pos] = ChipSlot{ChipID: 1000 + pos, ChipNum: 1}
	}
	_ = svc.saveState(ctx, 1, seed)

	if _, _, err := svc.GoldCollectThree(ctx, 1); !errors.Is(err, ErrChipBagFull) {
		t.Fatalf("want ErrChipBagFull on full bag, got %v", err)
	}
}
