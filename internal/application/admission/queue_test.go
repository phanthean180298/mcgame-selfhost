// The waiting line: order, places kept and given up, returning players, no more than the limit.
package admission

import (
	"fmt"
	"maps"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func newHall(names ...string) (map[string]struct{}, *Queue, *time.Time) {
	inside := map[string]struct{}{}
	for _, name := range names {
		inside[name] = struct{}{}
	}
	now := time.Now()
	q := NewQueue(func() map[string]struct{} { return maps.Clone(inside) })
	q.now = func() time.Time { return now }
	return inside, q, &now
}

func expect(t *testing.T, q *Queue, account string, limit, want int) {
	t.Helper()
	if got := q.Enter(account, limit); got != want {
		t.Fatalf("%s got place %d, want %d", account, got, want)
	}
}

func TestLineKeepsItsOrder(t *testing.T) {
	inside, q, now := newHall("p1", "p2")
	expect(t, q, "a", 2, 1)
	expect(t, q, "b", 2, 2)
	expect(t, q, "c", 2, 3)
	delete(inside, "p1")
	expect(t, q, "b", 2, 2)
	expect(t, q, "a", 2, 0)
	expect(t, q, "b", 2, 1)
	*now = now.Add(enterTime + time.Second)
	expect(t, q, "b", 2, 0)
}

func TestLineForgetsWhoStoppedAsking(t *testing.T) {
	_, q, now := newHall("p1")
	expect(t, q, "a", 1, 1)
	*now = now.Add(keepPlace + time.Second)
	expect(t, q, "b", 1, 1)
}

func TestReturningPlayerGoesFirst(t *testing.T) {
	_, q, _ := newHall("p1")
	expect(t, q, "a", 1, 1)
	q.Left("old")
	expect(t, q, "old", 1, 1)
	expect(t, q, "a", 1, 2)
	expect(t, q, "p1", 1, 0)
	expect(t, q, "anyone", 0, 0)
}

func TestNeverMoreThanTheLimit(t *testing.T) {
	_, q, _ := newHall()
	var wait sync.WaitGroup
	var entered atomic.Int64
	for i := range 200 {
		wait.Go(func() {
			if q.Enter(fmt.Sprint(i), 50) == 0 {
				entered.Add(1)
			}
		})
	}
	wait.Wait()
	if entered.Load() != 50 {
		t.Fatalf("%d entered", entered.Load())
	}
}
