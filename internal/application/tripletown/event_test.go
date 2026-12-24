// Open-sourced by BaoLT

package tripletown

import (
	"context"
	"math/rand/v2"
	"testing"
	"time"

	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/gamedata/models"
)

type stage struct {
	phases []Phase
	steps  int
	final  []Row
}

func (s *stage) Phase(phase Phase)                       { s.phases = append(s.phases, phase) }
func (s *stage) Steps(_ []int64, steps []map[string]any) { s.steps += len(steps) }
func (s *stage) Rank([]Row)                              {}
func (s *stage) Finish(_ string, rows []Row)             { s.final = rows }

func saturday(hour, minute int) time.Time {
	return time.Date(2026, 12, 26, hour, minute, 0, 0, models.GameTimezone)
}

func TestEventDay(t *testing.T) {
	now := saturday(12, 0)
	source := rand.New(rand.NewPCG(1, 2))
	event := &Event{now: func() time.Time { return now }, random: source.IntN}
	leader, friend := Player{ID: 1, Name: "a"}, Player{ID: 2, Name: "b"}
	if err := event.Enter(leader, leader, []int64{1, 2}); err != ErrClosed {
		t.Fatalf("before opening: %v", err)
	}
	show, phase := &stage{}, Closed
	now = saturday(12, 31)
	phase = event.tick(phase, show)
	if err := event.Enter(leader, leader, []int64{1}); err != ErrTeam {
		t.Fatalf("alone: %v", err)
	}
	for _, player := range []Player{leader, friend} {
		if err := event.Enter(player, leader, []int64{1, 2}); err != nil {
			t.Fatal(err)
		}
	}
	board := event.plazas[0].board
	if len(board.matches()) != 0 || len(board.cells) != Side*Side {
		t.Fatal("board does not start clean")
	}
	first := board.cells[cell{0, 0}]
	if _, err := event.Challenge(1, first.ID); err != ErrNotYet {
		t.Fatalf("too early: %v", err)
	}
	now = saturday(13, 1)
	phase = event.tick(phase, show)
	if _, err := event.Challenge(1, first.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := event.Challenge(2, first.ID); err != ErrBusy {
		t.Fatalf("fought twice: %v", err)
	}
	if _, removed := event.Fought(1, first.ID, true); !removed || len(board.cells) != Side*Side-1 {
		t.Fatal("beaten monster still there")
	}
	for i := range swapChances + 1 {
		_, err := event.Swap(2, board.cells[cell{3, 3}].ID, board.cells[cell{3, 4}].ID)
		if (i < swapChances) != (err == nil) {
			t.Fatalf("swap %d: %v", i, err)
		}
	}
	for minute := 5; minute < 60; minute += 5 {
		now = saturday(13, minute)
		phase = event.tick(phase, show)
		if board.holes() || len(board.matches()) != 0 {
			t.Fatal("board not settled after a round")
		}
	}
	now = saturday(14, 0)
	event.tick(phase, show)
	if len(show.final) != 1 || show.final[0].Score < 1 || show.steps == 0 {
		t.Fatalf("finish: %+v", show)
	}
	if len(show.phases) != 3 {
		t.Fatalf("phases: %v", show.phases)
	}
}

func TestFillFollowsDirection(t *testing.T) {
	for _, direction := range directions {
		board := newBoard(rand.New(rand.NewPCG(3, uint64(direction))).IntN)
		last := along(direction, 2, Side-1)
		before, next := board.cells[along(direction, 2, Side-2)], board.wait[direction][cell{0, 2}]
		delete(board.cells, last)
		board.fill(direction)
		if board.cells[last] != before || board.cells[along(direction, 2, 0)] != next {
			t.Fatalf("direction %d fills the wrong way", direction)
		}
	}
}

func TestTurnOrder(t *testing.T) {
	home := &plaza{direction: down}
	want := []int{left, up, down, right, up}
	for i, direction := range want {
		if home.turn(); home.direction != direction {
			t.Fatalf("turn %d: %d, want %d", i, home.direction, direction)
		}
	}
}

type memory struct {
	version int
	body    []byte
}

func (m *memory) Get(context.Context, int64, string) (int, []byte, error) {
	return m.version, m.body, nil
}
func (m *memory) Save(_ context.Context, _ int64, _ string, version int, body []byte) (bool, error) {
	if version != m.version {
		return false, nil
	}
	m.version, m.body = version+1, body
	return true, nil
}

func TestAwardOnce(t *testing.T) {
	awards, ctx := NewAwards(&memory{}), context.Background()
	if err := awards.Put(ctx, 1, "d", 2, 5); err != nil {
		t.Fatal(err)
	}
	if got, err := awards.Take(ctx, 1, "d"); err != nil || got != 5109 {
		t.Fatalf("take: %d %v", got, err)
	}
	if _, err := awards.Take(ctx, 1, "d"); err != teamevent.ErrNoAward {
		t.Fatalf("second take: %v", err)
	}
	if got := Bags(teamevent.Result{Rank: 6, Score: 20}); len(got) != 1 || got[0] != joinBag {
		t.Fatal(got)
	}
	if len(Bags(teamevent.Result{Rank: 6, Score: 19})) != 0 || len(Bags(teamevent.Result{Rank: 1})) != 0 {
		t.Fatal("bags")
	}
}
