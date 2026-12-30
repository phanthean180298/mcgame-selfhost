// Only the first player gets a merchant, and the number of merchants stays the same.
package merchants_test

import (
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"mcgame-server/internal/application/merchants"
)

const (
	atOnce = 5
	wait   = 30 * time.Minute
)

type field struct {
	mu   sync.Mutex
	away map[int]bool
	off  bool
	most int
	wait time.Duration
	stay time.Duration
}

func (f *field) set(id int, gone bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.away[id] = gone
}

func (f *field) out() []int {
	f.mu.Lock()
	defer f.mu.Unlock()
	ids := []int{}
	for id, gone := range f.away {
		if !gone {
			ids = append(ids, id)
		}
	}
	return ids
}

func newPool() (*merchants.Pool, *field) {
	f := &field{away: map[int]bool{}, most: atOnce, wait: wait}
	ids := []int{62, 63, 64, 65, 66, 67, 68, 69}
	return merchants.NewPool(ids, func(int) bool { return !f.off }, f.set, func(int) int { return 0 }, func() merchants.Limits { return merchants.Limits{AtOnce: f.most, Wait: f.wait, Stay: f.stay} }), f
}

var noon = time.Date(2026, 12, 30, 12, 0, 0, 0, time.UTC)

func TestTake_OnlyTheFirstOfFifty(t *testing.T) {
	pool, f := newPool()
	pool.Fill(noon)
	var won atomic.Int32
	var group sync.WaitGroup
	for range 50 {
		group.Go(func() {
			if _, _, taken := pool.Take(62, noon); taken {
				won.Add(1)
			}
		})
	}
	group.Wait()
	if won.Load() != 1 || len(f.out()) != atOnce-1 {
		t.Fatalf("%d winners, out %v", won.Load(), f.out())
	}
}

func TestFill_AnotherOneAfterTheWait(t *testing.T) {
	pool, f := newPool()
	pool.Fill(noon)
	pool.Take(62, noon)
	pool.Fill(noon.Add(wait - time.Second))
	if len(f.out()) != atOnce-1 {
		t.Fatalf("too early: %v", f.out())
	}
	pool.Fill(noon.Add(wait))
	if len(f.out()) != atOnce {
		t.Fatalf("none came: %v", f.out())
	}
}

func TestGiveBack_TheSameMerchantStaysOnce(t *testing.T) {
	pool, f := newPool()
	pool.Fill(noon)
	reference, giveBack, _ := pool.Take(62, noon)
	giveBack()
	giveBack()
	again, giveBack, _ := pool.Take(62, noon.Add(1))
	giveBack()
	if reference == "" || again != reference {
		t.Fatalf("one appearance has the references %q and %q", reference, again)
	}
	pool.Fill(noon.Add(2 * wait))
	if f.away[62] || len(f.out()) != atOnce {
		t.Fatalf("out %v", f.out())
	}
}

func TestFill_ClosedOnTheAdminPage(t *testing.T) {
	pool, f := newPool()
	pool.Fill(noon)
	f.off = true
	pool.Fill(noon)
	if _, _, taken := pool.Take(62, noon); taken || len(f.out()) != 0 {
		t.Fatalf("out %v", f.out())
	}
	f.off = false
	pool.Fill(noon)
	if len(f.out()) != atOnce {
		t.Fatalf("out %v", f.out())
	}
}

func TestFill_FollowsNewLimits(t *testing.T) {
	pool, f := newPool()
	pool.Fill(noon)
	f.most = 2
	pool.Fill(noon)
	if len(f.out()) != 2 {
		t.Fatalf("too many: %v", f.out())
	}
	pool.Take(62, noon)
	f.wait = time.Minute
	pool.Fill(noon.Add(time.Minute))
	if len(f.out()) != 2 {
		t.Fatalf("the shorter wait is not used: %v", f.out())
	}
}

func TestFill_MovesOnAfterItsTime(t *testing.T) {
	pool, f := newPool()
	f.most, f.stay = 2, 20*time.Minute
	pool.Fill(noon)
	first, _, _ := pool.Take(62, noon)
	pool.Fill(noon.Add(19 * time.Minute))
	if f.away[63] {
		t.Fatal("63 left too early")
	}
	pool.Fill(noon.Add(20 * time.Minute))
	if !f.away[63] || len(f.out()) != 1 {
		t.Fatalf("out %v", f.out())
	}
	pool.Fill(noon.Add(wait))
	if second, _, taken := pool.Take(62, noon.Add(wait)); !taken || second == first {
		t.Fatalf("a new appearance has the reference %q again", second)
	}
}
