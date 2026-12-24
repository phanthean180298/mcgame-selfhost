// Open-sourced by BaoLT

package tula

import (
	"math/rand/v2"
	"testing"
	"time"

	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/gamedata/models"
)

type stage struct {
	waves, starts, homes, ends int
	winner                     int
	standings                  []Standing
}

func (s *stage) Phase(Phase)                          {}
func (s *stage) Start(map[int64]int)                  { s.starts++ }
func (s *stage) Wave([]int64, map[string]interface{}) { s.waves++ }
func (s *stage) Sync([]int64, map[string]interface{}) {}
func (s *stage) Heal(map[int64]int)                   {}
func (s *stage) End([]int64, map[string]interface{})  { s.ends++ }
func (s *stage) SendHome([]int64)                     { s.homes++ }
func (s *stage) Finish(_ string, winner int, standings []Standing) {
	s.winner, s.standings = winner, standings
}

func at(hour, minute, second int) time.Time {
	return time.Date(2026, 12, 26, hour, minute, second, 0, models.GameTimezone)
}

func newEvent(now *time.Time) *Event {
	return &Event{now: func() time.Time { return *now }, random: rand.New(rand.NewPCG(3, 4)).Float64}
}

func TestWholeDay(t *testing.T) {
	now := at(15, 40, 0)
	event, show := newEvent(&now), &stage{}
	if err := event.Enter(teamevent.Player{ID: 9}, 79); err != ErrLevel {
		t.Fatal(err)
	}
	for id := int64(1); id <= 4; id++ {
		if err := event.Enter(teamevent.Player{ID: id}, 80+int(id)); err != nil {
			t.Fatal(err)
		}
	}
	before := now
	run := func(until time.Time) {
		for now = before.Add(time.Second); !now.After(until); now = now.Add(time.Second) {
			before = event.tick(before, show)
		}
		now = until
	}
	run(at(16, 0, 1))
	if show.starts != 1 || show.waves != 1 || event.Side(4) != event.Side(1) || event.Side(3) != event.Side(2) || event.Side(4) == event.Side(3) {
		t.Fatalf("start: %+v", show)
	}
	side := event.Side(1)
	var enemy, own *Unit
	for _, unit := range event.field.soldiers {
		if unit.Side == side {
			own = unit
		} else {
			enemy = unit
		}
	}
	x, y := int(enemy.X*pixels), int(enemy.Y*pixels)
	if _, _, err := event.Challenge(1, own.ID, x, y); err != ErrOwn {
		t.Fatal(err)
	}
	if _, _, err := event.Challenge(1, enemy.ID, x+2000, y); err != ErrFar {
		t.Fatal(err)
	}
	if _, _, err := event.Challenge(1, enemy.ID, x, y); err != nil {
		t.Fatal(err)
	}
	if _, _, err := event.Challenge(4, enemy.ID, x, y); err != ErrBusy {
		t.Fatal(err)
	}
	run(at(16, 0, 20))
	if int(enemy.X*pixels) != x {
		t.Fatal("a fought soldier walked on")
	}
	event.Fought(1, enemy.ID, true)
	if !enemy.Dead || event.find(1).score != soldierGain {
		t.Fatal("soldier not beaten")
	}
	if !event.MayAttack(1, 2) || event.MayAttack(1, 4) {
		t.Fatal("wrong sides may fight")
	}
	event.Beaten(1, 2)
	run(at(18, 3, 0))
	if show.waves != 40 && event.field.hp[Alliance] > 0 && event.field.hp[Demons] > 0 {
		t.Fatalf("waves: %d", show.waves)
	}
	if show.ends != 1 || show.homes != 1 || show.winner == 0 || show.standings[0].ID != 1 {
		t.Fatalf("end: %+v", show)
	}
}

func TestTowerFallsAndRaisesTheLevel(t *testing.T) {
	now := at(15, 40, 0)
	event, show := newEvent(&now), &stage{}
	if err := event.Enter(teamevent.Player{ID: 1}, 90); err != nil {
		t.Fatal(err)
	}
	before := now
	now = at(16, 0, 0)
	event.tick(before, show)
	for _, tower := range event.field.towers {
		if tower.Side != Demons || tower.Lane != 0 {
			continue
		}
		for range 5 {
			if _, _, err := event.Challenge(1, tower.ID, int(tower.X*pixels), int(tower.Y*pixels)); err != nil {
				t.Fatal(err)
			}
			event.Fought(1, tower.ID, true)
		}
		if !tower.Dead {
			t.Fatal("tower stands")
		}
	}
	if event.find(1).score != 2*towerGain || event.field.level(Alliance) != 1 || event.field.level(Demons) != 0 {
		t.Fatalf("score %d", event.find(1).score)
	}
	event.field.hp[Demons] = centerWin
	event.Fought(1, event.field.centers[len(event.field.centers)-1].ID, true)
	before = now
	now = now.Add(time.Second)
	event.tick(before, show)
	if show.winner != Alliance || show.ends != 1 {
		t.Fatalf("base fell: %+v", show)
	}
}
