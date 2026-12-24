// Open-sourced by BaoLT

package gemplaza

import (
	"math/rand/v2"
	"testing"
	"time"

	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/gamedata/models"
)

func rowOf(kinds ...int) []*Stone {
	row := make([]*Stone, len(kinds))
	for i, kind := range kinds {
		if kind != 0 {
			row[i] = &Stone{ID: i, Kind: kind}
		}
	}
	return row
}

func TestSettle(t *testing.T) {
	cases := []struct {
		name  string
		row   []*Stone
		total int
		left  int
	}{
		{"three that meet", rowOf(Blue, Red, 0, Red, Red, Green), 3, 2},
		{"three without a gap stay", rowOf(Blue, Red, Red, Red, Green), 0, 5},
		{"chain pays more", rowOf(Blue, Green, Red, 0, Red, Red, Green, Green, Yellow), 3 + 6, 2},
		{"the first stone is not counted", rowOf(Red, 0, Red, Red), 0, 3},
		{"at the end of the row", rowOf(Blue, Red, Red, 0, Red), 3, 1},
	}
	for _, test := range cases {
		points := Points{}
		for chain := 0; settle(test.row, chain, &points); chain++ {
		}
		left := 0
		for _, stone := range test.row {
			if stone != nil {
				left++
			}
		}
		if points.Total != test.total || left != test.left {
			t.Errorf("%s: %d points, %d left", test.name, points.Total, left)
		}
	}
}

func TestMineTakesNeighbours(t *testing.T) {
	row := &Row{queue: rowOf(Red, Blue, Mine, Mine, Green, Red)}
	if points := row.beat(2); points != 4 {
		t.Fatalf("points: %d", points)
	}
	for i, dead := range []bool{false, true, true, true, true, false} {
		if row.queue[i].Dead != dead {
			t.Fatalf("stone %d", i)
		}
	}
}

type stage struct {
	rolls, homes int
	final        []Standing
	phases       []Phase
}

func (s *stage) Phase(phase Phase)                     { s.phases = append(s.phases, phase) }
func (s *stage) Roll([]int64, []interface{})           { s.rolls++ }
func (s *stage) Finish(_ string, standings []Standing) { s.final = standings }
func (s *stage) SendHome()                             { s.homes++ }

func TestEventDay(t *testing.T) {
	at := func(day, hour, minute int) time.Time {
		return time.Date(2026, 12, day, hour, minute, 0, 0, models.GameTimezone)
	}
	if PhaseAt(at(20, 14, 40)) != Closed || PhaseAt(at(27, 14, 40)) != Playing {
		t.Fatal("not every second Sunday")
	}
	now := at(27, 14, 25)
	event := &Event{now: func() time.Time { return now }, random: rand.New(rand.NewPCG(1, 2)).IntN}
	leader, friend := Player{ID: 1, Name: "a"}, Player{ID: 2, Name: "b"}
	if err := event.Enter(leader, 49, leader, []int64{1, 2}); err != ErrLevel {
		t.Fatalf("level: %v", err)
	}
	for _, player := range []Player{leader, friend} {
		if err := event.Enter(player, 50, leader, []int64{1, 2}); err != nil {
			t.Fatal(err)
		}
	}
	show, before := &stage{}, now
	step := func(next time.Time) {
		now = next
		before = event.tick(before, show)
	}
	step(at(27, 14, 30))
	row := event.teams[0].row
	if len(row.queue) != popSize || len(row.pre) != preSize {
		t.Fatalf("first roll: %d and %d", len(row.queue), len(row.pre))
	}
	stone := row.queue[4]
	stone.Kind = Red
	if _, err := event.Challenge(1, stone.ID); err != nil {
		t.Fatal(err)
	}
	if _, _, err := event.ChangeColor(2, stone.ID, 1); err != ErrBusy {
		t.Fatalf("fought stone changed: %v", err)
	}
	if _, beaten := event.Fought(1, stone.ID, true); !beaten || event.teams[0].points.Total != 1 {
		t.Fatal("stone not beaten")
	}
	for i := range changesRound + 1 {
		if _, _, err := event.ChangeColor(2, row.queue[1].ID, i%4); (i < changesRound) != (err == nil) {
			t.Fatalf("change %d: %v", i, err)
		}
	}
	for minute := 35; minute < 60; minute += 5 {
		step(at(27, 14, minute))
	}
	for minute := 0; minute <= 35; minute++ {
		step(at(27, 15, minute))
	}
	if show.homes != 1 || len(show.final) != 1 || len(show.phases) != 2 {
		t.Fatalf("%+v", show)
	}
	if !event.teams[0].over && show.rolls != rounds {
		t.Fatalf("rolls: %d", show.rolls)
	}
}

func TestBags(t *testing.T) {
	if got := Bags(teamevent.Result{Rank: 1, Score: 100}); len(got) != 2 || got[0] != 4704 || got[1] != 4697 {
		t.Fatal(got)
	}
	if got := Bags(teamevent.Result{Rank: 1}); len(got) != 0 {
		t.Fatal(got)
	}
}
