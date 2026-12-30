// Only the first player gets a merchant, and the number of merchants stays the same.
package merchants_test

import (
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"mcgame-server/internal/application/merchants"
)

type field struct {
	mu   sync.Mutex
	away map[int]bool
	off  bool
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
	f := &field{away: map[int]bool{}}
	ids := []int{62, 63, 64, 65, 66, 67, 68, 69}
	return merchants.NewPool(ids, func(int) bool { return !f.off }, f.set, func(int) int { return 0 }), f
}

var noon = time.Date(2026, 12, 30, 12, 0, 0, 0, time.UTC)

func TestTake_OnlyTheFirstOfFifty(t *testing.T) {
	pool, f := newPool()
	pool.Fill(noon)
	var won atomic.Int32
	var group sync.WaitGroup
	for range 50 {
		group.Go(func() {
			if _, taken := pool.Take(62, noon); taken {
				won.Add(1)
			}
		})
	}
	group.Wait()
	if won.Load() != 1 || len(f.out()) != merchants.AtOnce-1 {
		t.Fatalf("%d winners, out %v", won.Load(), f.out())
	}
}

func TestFill_AnotherOneAfterTheWait(t *testing.T) {
	pool, f := newPool()
	pool.Fill(noon)
	pool.Take(62, noon)
	pool.Fill(noon.Add(merchants.Wait - time.Second))
	if len(f.out()) != merchants.AtOnce-1 {
		t.Fatalf("too early: %v", f.out())
	}
	pool.Fill(noon.Add(merchants.Wait))
	if len(f.out()) != merchants.AtOnce {
		t.Fatalf("none came: %v", f.out())
	}
}

func TestGiveBack_TheSameMerchantStaysOnce(t *testing.T) {
	pool, f := newPool()
	pool.Fill(noon)
	giveBack, _ := pool.Take(62, noon)
	giveBack()
	giveBack()
	pool.Fill(noon.Add(2 * merchants.Wait))
	if f.away[62] || len(f.out()) != merchants.AtOnce {
		t.Fatalf("out %v", f.out())
	}
}

func TestFill_ClosedOnTheAdminPage(t *testing.T) {
	pool, f := newPool()
	pool.Fill(noon)
	f.off = true
	pool.Fill(noon)
	if _, taken := pool.Take(62, noon); taken || len(f.out()) != 0 {
		t.Fatalf("out %v", f.out())
	}
	f.off = false
	pool.Fill(noon)
	if len(f.out()) != merchants.AtOnce {
		t.Fatalf("out %v", f.out())
	}
}
