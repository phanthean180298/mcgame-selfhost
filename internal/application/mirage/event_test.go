// Open-sourced by BaoLT

package mirage

import (
	"math/rand/v2"
	"testing"
	"time"

	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/gamedata/models"
)

type stage struct{ appeared, homes int }

func (s *stage) Phase(Phase)                  {}
func (s *stage) Appear([]int64, int, []Thing) { s.appeared++ }
func (s *stage) SendHome([]int64)             { s.homes++ }

func at(day, hour, minute int) time.Time {
	return time.Date(2027, 1, day, hour, minute, 0, 0, models.GameTimezone)
}

func TestRace(t *testing.T) {
	now := at(3, 14, 10)
	event := NewEvent(func(int) [][2]int {
		return ParseSpots("1,1|2,2|3,3|4,4|5,5|6,6|7,7|8,8|9,9|bad|10,10|11,11|12,12|13,13")
	})
	event.now, event.random = func() time.Time { return now }, rand.New(rand.NewPCG(5, 6)).IntN
	if PhaseAt(at(10, 14, 40)) != Closed || PhaseAt(now) != Entry {
		t.Fatal("wrong day")
	}
	if _, err := event.Room(1, 49); err != ErrLevel {
		t.Fatal(err)
	}
	if room, err := event.Room(1, 50); err != nil || !IsRoom(room) {
		t.Fatal(room, err)
	}
	if _, err := event.Start(teamevent.Player{ID: 1}, 50); err != ErrNotYet {
		t.Fatal(err)
	}
	now = at(3, 14, 30)
	for id := int64(1); id <= 2; id++ {
		if mapID, err := event.Start(teamevent.Player{ID: id}, 50); err != nil || mapID != firstMap {
			t.Fatal(mapID, err)
		}
	}
	things := event.Things(1)
	if len(things) != len(floorPlan) {
		t.Fatalf("things: %d", len(things))
	}
	if _, err := event.Claim(1, things[0].ID); err != nil {
		t.Fatal(err)
	}
	if _, err := event.Claim(2, things[0].ID); err != ErrBusy {
		t.Fatal(err)
	}
	if viewers, _ := event.Settle(things[0].ID, true); len(viewers) != 2 || len(event.Things(2)) != len(floorPlan)-1 {
		t.Fatal("monster still stands")
	}
	show, before := &stage{}, now
	now = now.Add(returnTime)
	event.tick(before, show)
	if show.appeared != 1 || len(event.Things(1)) != len(floorPlan) {
		t.Fatal("monster did not return")
	}
	if rivals := event.Rivals(1, nil); len(rivals) != 1 || rivals[0] != 2 {
		t.Fatal(rivals)
	}
	for number := 1; number < Floors; number++ {
		gate, _, _, ok := event.Gate(2)
		if !ok || !IsGate(gate) {
			t.Fatal("no gate")
		}
		_, arrival, err := event.Climb(2, gate)
		if err != nil || (arrival != nil) != (number == Floors-1) {
			t.Fatal(number, arrival, err)
		}
	}
	if rank := event.Rank(); len(rank) != 1 || rank[0].ID != 2 {
		t.Fatal(rank)
	}
	if _, _, err := event.Climb(1, firstGate+5); err != ErrGone {
		t.Fatal(err)
	}
	if floor := FloorOf(event.Jump([]int64{1})); floor < 1 || floor > charmFloors {
		t.Fatal(floor)
	}
}

func TestPrizes(t *testing.T) {
	rows := []*models.PlanTemplate{{Ii: 1, N: 1, R: 7}, {Ii: 2, N: 3, R: 3}, {Ii: 3, N: 1}}
	if id, _ := Pick(rows, 0.69); id != 1 {
		t.Fatal(id)
	}
	if id, count := Pick(rows, 0.999); id != 2 || count != 3 {
		t.Fatal(id, count)
	}
	for rank, bag := range map[int]int{1: 4612, 3: 4614, 4: 4615, 10: 4615, 11: 4616} {
		if got := bags(teamevent.Result{Rank: rank}); got[0] != bag {
			t.Fatal(rank, got)
		}
	}
}
