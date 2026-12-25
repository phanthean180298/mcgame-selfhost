// "Chu Ma Điện", every day: teams go in from 13:00 to 13:05, the monsters come at 13:07. The guide of the NPC sets
// the hours, level 120, teams of three or more, five teams at most, and no way back in on the same day.
// The hall ends when the king falls, as his script takes the others away, or at 14:00, an hour that is set here.
package demonhall

import (
	"errors"
	"math/rand/v2"
	"sync"
	"time"

	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/gamedata/models"
)

const (
	MapID      = 2005
	MinLevel   = 120
	MinTeam    = 3
	maxTeams   = 5
	returnTime = 5 * time.Minute
	entryTime  = 5 * time.Minute
	quietTime  = 7 * time.Minute
)

type Phase int

const (
	Closed Phase = iota
	Entry
	Waiting
	Playing
)

var (
	ErrClosed = errors.New("the hall is closed")
	ErrLevel  = errors.New("level too low")
	ErrTeam   = errors.New("team too small")
	ErrFull   = errors.New("five teams are inside")
	ErrBeen   = errors.New("already been inside today")
	ErrGone   = errors.New("monster is gone")
	ErrBusy   = errors.New("monster is fighting")
)

type Monster struct {
	ID, NPC, X, Y int
	busy          bool
	back          time.Time
}

func (m *Monster) stands() bool { return m.back.IsZero() }

type Event struct {
	mu       sync.Mutex
	now      func() time.Time
	random   func(int) int
	spots    func() [][2]int
	day      string
	been     map[int64]bool
	teams    map[int64]bool
	monsters []*Monster
	won      time.Time
}

func NewEvent(spots func() [][2]int) *Event {
	return &Event{now: time.Now, random: rand.IntN, spots: spots}
}

func PhaseAt(now time.Time) Phase {
	session, opened := eventplan.Last(eventplan.DemonHall, now)
	switch {
	case !opened:
		return Closed
	case !now.Before(session.Close):
		return Closed
	case now.Before(session.Open.Add(entryTime)):
		return Entry
	case now.Before(session.Open.Add(quietTime)):
		return Waiting
	default:
		return Playing
	}
}

func IsMonster(id int) bool { return id >= firstMonster && id < firstMonster+len(hallPlan) }

func (e *Event) renew(now time.Time) {
	if today := now.In(models.GameTimezone).Format(time.DateOnly); e.day != today {
		e.day, e.been, e.teams, e.monsters, e.won = today, map[int64]bool{}, map[int64]bool{}, nil, time.Time{}
	}
}

func (e *Event) Enter(id, teamID int64, teamSize, level int) error {
	e.mu.Lock()
	defer e.mu.Unlock()
	now := e.now()
	e.renew(now)
	switch {
	case PhaseAt(now) != Entry:
		return ErrClosed
	case level < MinLevel:
		return ErrLevel
	case teamSize < MinTeam:
		return ErrTeam
	case e.been[id]:
		return ErrBeen
	case !e.teams[teamID] && len(e.teams) >= maxTeams:
		return ErrFull
	}
	e.been[id], e.teams[teamID] = true, true
	return nil
}

func (e *Event) MayStay(id int64) bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	now := e.now()
	e.renew(now)
	return PhaseAt(now) != Closed && e.been[id] && (e.won.IsZero() || now.Before(e.won.Add(leaveAfter)))
}

func (e *Event) Monsters() []Monster {
	e.mu.Lock()
	defer e.mu.Unlock()
	standing := []Monster{}
	for _, monster := range e.monsters {
		if monster.stands() {
			standing = append(standing, *monster)
		}
	}
	return standing
}

func (e *Event) Claim(playerID int64, id int) (Monster, error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if PhaseAt(e.now()) != Playing || !e.been[playerID] {
		return Monster{}, ErrClosed
	}
	for _, monster := range e.monsters {
		if monster.ID != id || !monster.stands() {
			continue
		}
		if monster.busy {
			return Monster{}, ErrBusy
		}
		monster.busy = true
		return *monster, nil
	}
	return Monster{}, ErrGone
}

func (e *Event) Settle(id int, beaten bool) (gone []int) {
	e.mu.Lock()
	defer e.mu.Unlock()
	for _, monster := range e.monsters {
		if monster.ID != id {
			continue
		}
		monster.busy = false
		if !beaten {
			return nil
		}
		if monster.NPC != King {
			monster.back = e.now().Add(returnTime)
			return []int{id}
		}
		for _, one := range e.monsters {
			gone = append(gone, one.ID)
		}
		e.monsters, e.won = nil, e.now()
		return gone
	}
	return nil
}

func (e *Event) Guests() []int64 {
	e.mu.Lock()
	defer e.mu.Unlock()
	ids := make([]int64, 0, len(e.been))
	for id := range e.been {
		ids = append(ids, id)
	}
	return ids
}
