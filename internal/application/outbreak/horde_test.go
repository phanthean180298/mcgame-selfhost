// Checks the daily limit and the prizes of the demon soldiers.
package outbreak

import (
	"context"
	"testing"
	"time"
)

type memory struct {
	version int
	state   []byte
	lost    int
}

func (m *memory) Get(context.Context, int64, string) (int, []byte, error) {
	return m.version, m.state, nil
}

func (m *memory) Save(_ context.Context, _ int64, _ string, version int, state []byte) (bool, error) {
	if m.lost > 0 {
		m.lost--
		return false, nil
	}
	if version != m.version {
		return false, nil
	}
	m.version, m.state = version+1, state
	return true, nil
}

func TestPaidWins(t *testing.T) {
	for _, tc := range []struct{ day, vip, want int }{{25, 0, 3}, {25, 3, 4}, {25, 6, 5}, {25, 9, 6}, {26, 0, 6}, {27, 8, 8}} {
		if got := PaidWins(at(tc.day, 12, 0), tc.vip); got != tc.want {
			t.Fatalf("%+v: got %d", tc, got)
		}
	}
}

func TestWinsAreCountedPerDay(t *testing.T) {
	store := &memory{lost: 1}
	wins, now := NewHordeWins(store), at(25, 12, 0)
	for i := range 4 {
		left, paid, err := wins.Take(context.Background(), 1, now, 0)
		if err != nil || paid != (i < 3) || left != max(2-i, 0) {
			t.Fatalf("win %d: %d %v %v", i, left, paid, err)
		}
	}
	if left, paid, _ := wins.Take(context.Background(), 1, now.Add(24*time.Hour), 0); !paid || left != 5 {
		t.Fatal("a new day starts again")
	}
}

func TestHordePrizes(t *testing.T) {
	roll := func(value int) func(int) int { return func(int) int { return value - 1 } }
	for _, tc := range []struct {
		npc, roll                    int
		gift                         bool
		fruit, energy, medal, gifted int
	}{
		{Soldier, 30, false, 1, 1, 0, 0}, {Soldier, 31, true, 1, 0, 0, 0},
		{Veteran, 29, false, 1, 1, 100, 0}, {Veteran, 30, false, 1, 1, 0, 0},
		{Elite, 49, true, 2, 2, 405, 1}, {Elite, 50, false, 2, 1, 405, 0},
	} {
		got := HordePrizeOf(tc.npc, tc.gift, roll(tc.roll))
		if got.Items[ElementFruit] != tc.fruit || got.Items[EnergyFruit] != tc.energy || got.Medal != tc.medal || got.Items[EliteGift] != tc.gifted {
			t.Fatalf("%+v: %+v", tc, got)
		}
	}
}

func TestSoldiersStandAllDay(t *testing.T) {
	horde, watch := NewHorde(func(int) [][2]int {
		spots := make([][2]int, 20)
		for i := range spots {
			spots[i] = [2]int{i, i}
		}
		return spots
	}), &stage{}
	horde.now = func() time.Time { return at(25, 3, 0) }
	horde.tick(false, watch)
	first := horde.On(HordeMap)[0]
	if watch.appeared != 10 || !horde.Has(first.ID) || (&Raid{plan: Plan{FirstID: raidIDs}}).Has(first.ID) {
		t.Fatalf("%+v", watch)
	}
	if _, err := horde.Claim(HordeMap, first.ID, HordeLevel); err != nil {
		t.Fatal(err)
	}
	if gone, chief := horde.Settle(first.ID, true); !gone || chief != nil {
		t.Fatal("no chief comes for a soldier")
	}
}
