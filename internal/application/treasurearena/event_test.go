// Plays the arena with a false clock and a false map: doors, losers, chests, winners.
package treasurearena

import (
	"errors"
	"slices"
	"testing"
	"time"

	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/domain/rewardbook"
)

type spot struct {
	channel  int
	fighting bool
}

type falseStage struct {
	there  map[int64]spot
	home   []int64
	chests map[int64][]Chest
	won    []int64
	order  []string
}

func (s *falseStage) Here(id int64) (int, bool, bool) {
	at, here := s.there[id]
	return at.channel, here, at.fighting
}
func (s *falseStage) Phase(Phase)          {}
func (s *falseStage) Tell([]int64, string) {}
func (s *falseStage) Won(ids []int64)      { s.won = append(s.won, ids...) }
func (s *falseStage) SendHome(ids []int64) []int64 {
	still := []int64{}
	for _, id := range ids {
		if s.there[id].fighting {
			still = append(still, id)
			continue
		}
		delete(s.there, id)
		s.home = append(s.home, id)
		s.order = append(s.order, "home")
	}
	return still
}
func (s *falseStage) Appear(viewers []int64, chests []Chest) {
	s.order = append(s.order, "chests")
	for _, id := range viewers {
		s.chests[id] = chests
	}
}

type play struct {
	*testing.T
	*Event
	stage *falseStage
	clock time.Time
	last  time.Time
}

func (p *play) at(minute int) *play {
	p.Helper()
	p.clock = time.Date(2027, 1, 2, 19, minute, 0, 0, eventplan.Zone)
	for range 3 {
		p.last = p.tick(p.last, p.stage)
		p.clock = p.clock.Add(time.Second)
	}
	return p
}

func newPlay(t *testing.T, channels map[int64]int) *play {
	t.Helper()
	p := &play{T: t, stage: &falseStage{there: map[int64]spot{}, chests: map[int64][]Chest{}}}
	p.Event = NewEvent(func() [][2]int { return make([][2]int, 30) })
	p.now = func() time.Time { return p.clock }
	p.last = time.Date(2027, 1, 2, 18, 59, 0, 0, eventplan.Zone)
	p.at(5)
	for id, channel := range channels {
		if err := p.Enter(id, MinLevel, channel); err != nil {
			t.Fatal(err)
		}
		p.stage.there[id] = spot{channel: channel}
	}
	return p.at(6)
}

func TestDoors(t *testing.T) {
	p := newPlay(t, map[int64]int{1: 3, 2: 3})
	if err := p.Enter(9, MinLevel-1, 3); !errors.Is(err, ErrLevel) {
		t.Error(err)
	}
	if err := p.Enter(1, MinLevel, 3); err != nil {
		t.Error("going out and in again is free while the doors are open:", err)
	}
	if p.MayAttack(1, 2) {
		t.Error("a fight before the doors close")
	}
	p.at(15)
	if err := p.Enter(9, MinLevel, 3); !errors.Is(err, ErrLate) {
		t.Error(err)
	}
	if !p.MayAttack(1, 2) || p.MayAttack(1, 9) {
		t.Error("only those in the arena fight")
	}
	p.clock = p.clock.AddDate(0, 0, 1)
	if err := p.Enter(9, MinLevel, 3); !errors.Is(err, ErrClosed) {
		t.Error(err)
	}
}

func TestLoserWatchesAndLeavesBeforeTheChests(t *testing.T) {
	p := newPlay(t, map[int64]int{1: 3, 2: 3, 3: 3}).at(15)
	p.Beaten(1, 2)
	p.at(20)
	if len(p.stage.home) != 0 || !p.MayStay(2, 3) || p.MayAttack(2, 3) || p.MayAttack(3, 2) {
		t.Error("the loser stays and watches, without fighting")
	}
	p.at(50)
	p.at(60)
	if !slices.Equal(p.stage.order, []string{"home", "chests"}) || !slices.Equal(p.stage.home, []int64{2}) {
		t.Fatalf("order %v, home %v", p.stage.order, p.stage.home)
	}
	if p.MayStay(2, 3) || p.MayAttack(1, 3) || p.stage.chests[2] != nil || len(p.stage.chests[1]) != 20 {
		t.Error("only those who are left see the 20 chests, and nobody fights any more")
	}
	if slices.Sort(p.stage.won); !slices.Equal(p.stage.won, []int64{1, 3}) {
		t.Errorf("won %v", p.stage.won)
	}
}

func TestLastOneGetsTheChestsAtOnce(t *testing.T) {
	p := newPlay(t, map[int64]int{1: 3, 2: 3}).at(15)
	p.stage.there[2] = spot{channel: 3, fighting: true}
	p.Beaten(1, 2)
	p.at(20)
	if len(p.stage.order) != 0 {
		t.Fatal("the chests wait until the loser is gone")
	}
	p.stage.there[2] = spot{channel: 3}
	p.at(21)
	chests := p.stage.chests[1]
	if len(chests) != 20 || !slices.Equal(p.stage.order, []string{"home", "chests"}) {
		t.Fatalf("%d chests, order %v", len(chests), p.stage.order)
	}
	if _, err := p.Claim(2, chests[0].ID); !errors.Is(err, ErrNotIn) {
		t.Error(err)
	}
	for i, chest := range chests {
		got, err := p.Claim(1, chest.ID)
		if err != nil || got.Item != chest.Item {
			t.Fatal(got, err)
		}
		if _, err := p.Claim(1, chest.ID); !errors.Is(err, ErrGone) {
			t.Fatal("opened twice")
		}
		if i == 0 {
			p.PutBack(chest.ID)
			if _, err := p.Claim(1, chest.ID); err != nil {
				t.Fatal("a chest that failed is closed again:", err)
			}
		}
		p.Opened(chest.ID)
	}
	if p.at(22); !slices.Equal(p.stage.home, []int64{2, 1}) {
		t.Errorf("home %v after the last chest", p.stage.home)
	}
}

func TestFightThatIsStillOnWhenThePrizesCome(t *testing.T) {
	p := newPlay(t, map[int64]int{1: 3, 2: 3}).at(15)
	p.stage.there[1], p.stage.there[2] = spot{3, true}, spot{3, true}
	p.at(60)
	if len(p.stage.won) != 0 {
		t.Error("nobody has won before the fight is over")
	}
	p.Beaten(2, 1)
	p.stage.there[1], p.stage.there[2] = spot{3, false}, spot{3, false}
	if p.at(61); !slices.Equal(p.stage.won, []int64{2}) || !slices.Equal(p.stage.home, []int64{1}) {
		t.Errorf("won %v, home %v", p.stage.won, p.stage.home)
	}
}

func TestChannelsAreApart(t *testing.T) {
	p := newPlay(t, map[int64]int{1: 3, 2: 3, 3: 4}).at(15)
	if p.MayAttack(1, 3) || !slices.Equal(p.stage.home, []int64{3}) || len(p.stage.won) != 0 {
		t.Errorf("one alone in a channel goes home, home %v, won %v", p.stage.home, p.stage.won)
	}
}

func TestAwayIsOutAndTheEndSendsEveryoneHome(t *testing.T) {
	p := newPlay(t, map[int64]int{1: 3, 2: 3, 3: 3}).at(15)
	delete(p.stage.there, 3)
	p.at(16)
	if !p.MayAttack(1, 3) {
		t.Error("a short break of the line does not count")
	}
	p.at(18)
	if p.MayAttack(1, 3) {
		t.Error("away for two minutes is out")
	}
	p.at(70)
	if slices.Sort(p.stage.home); !slices.Contains(p.stage.home, 1) || !slices.Contains(p.stage.home, 2) || p.MayStay(1, 3) {
		t.Errorf("home %v", p.stage.home)
	}
}

func TestPrizesFollowTheAdminPage(t *testing.T) {
	t.Cleanup(func() { _ = prizes.Set(nil) })
	if err := prizes.Set(rewardbook.Rows(prizeFields, []float64{24, 3, 6, 20}, []float64{26, 1, 1, 20})); err != nil {
		t.Fatal(err)
	}
	p := newPlay(t, map[int64]int{1: 3, 2: 3}).at(15)
	p.Beaten(1, 2)
	p.at(20)
	if chests := p.stage.chests[1]; len(chests) != 30 {
		t.Errorf("%d chests for 30 spots", len(chests))
	}
}
