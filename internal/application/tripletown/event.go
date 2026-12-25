// Open-sourced by BaoLT

// "Tiêu trừ khoái lạc" (activity 55) by the client's own guide: every Saturday teams of two or more may
// enter from 12:30, play from 13:00 to 14:00 and take their award until midnight. Every five minutes the
// board eliminates three or more alike in a row, again and again until nothing matches. After three
// eliminations the monsters turn on their own; a team may change the turn ten times and each player may
// swap three times. One point per monster, times the length of the chain, and one for a monster beaten in
// a fight are set here because the client names no numbers. Boards live in memory, awards are saved.
package tripletown

import (
	"errors"
	"math/rand/v2"
	"slices"
	"sync"
	"time"

	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/gamedata/models"
)

const (
	ActivityID    = 55
	MapID         = 87
	RoundTime     = 5 * time.Minute
	entryTime     = 30 * time.Minute
	turnAfter     = 3
	turnChances   = 10
	swapChances   = 3
	maxChain      = 31
	reduceTurn    = 4
	hastenMinimum = 1
)

type Phase int

const (
	Closed Phase = iota
	Entry
	Playing
	Finished
)

var (
	ErrClosed    = errors.New("event not open")
	ErrTeam      = errors.New("team of two needed")
	ErrFull      = errors.New("board has all its players")
	ErrOtherTeam = errors.New("already plays with another team")
	ErrNotIn     = errors.New("not in the event")
	ErrNotYet    = errors.New("operations not started")
	ErrGone      = errors.New("monster not on the board")
	ErrBusy      = errors.New("monster is being fought")
	ErrNotNear   = errors.New("monsters not next to each other")
	ErrNoSwaps   = errors.New("no swaps left")
	ErrNoTurns   = errors.New("no turn changes left")
	ErrTurn      = errors.New("turn cannot be changed that way")
)

var (
	turnOrder = []int{1, 1, 2, 3, 3}
	turnSteps = map[int]int{1: 6, 2: 4, 3: 2}
)

type Player = teamevent.Player

type plaza struct {
	leader    Player
	members   []Player
	swaps     map[int64]int
	board     *Board
	direction int
	turnTime  int
	turnType  int
	turnAfter int
	chances   int
	score     int
}

func (p *plaza) has(id int64) bool {
	return slices.ContainsFunc(p.members, func(member Player) bool { return member.ID == id })
}

func (p *plaza) ids() []int64 {
	ids := make([]int64, len(p.members))
	for i, member := range p.members {
		ids[i] = member.ID
	}
	return ids
}

func (p *plaza) turn() {
	kind := p.turnType
	if kind == 0 {
		kind = turnOrder[p.turnTime%len(turnOrder)]
	}
	p.direction = (p.direction + turnSteps[kind]) % turns
	p.turnTime++
	p.turnType, p.turnAfter = 0, turnAfter
}

type Event struct {
	mu     sync.Mutex
	now    func() time.Time
	random func(int) int
	day    string
	round  int
	plazas []*plaza
}

func NewEvent() *Event {
	return &Event{now: time.Now, random: rand.IntN}
}

func PhaseAt(now time.Time) Phase {
	session, opened := eventplan.Last(eventplan.TripleTown, now)
	switch {
	case !opened:
		return Closed
	case !now.Before(session.Close):
		return Finished
	case now.Before(session.Open.Add(entryTime)):
		return Entry
	default:
		return Playing
	}
}

func Shown(now time.Time) bool { return PhaseAt(now) != Closed }

func dayOf(now time.Time) string { return now.In(models.GameTimezone).Format(time.DateOnly) }

func (e *Event) plazaOf(id int64) *plaza {
	for _, one := range e.plazas {
		if one.has(id) {
			return one
		}
	}
	return nil
}

func (e *Event) Enter(player Player, leader Player, team []int64) error {
	e.mu.Lock()
	defer e.mu.Unlock()
	now := e.now()
	if phase := PhaseAt(now); phase != Entry && phase != Playing {
		return ErrClosed
	}
	e.renew(now)
	if e.plazaOf(player.ID) != nil {
		return nil
	}
	if len(team) < teamevent.TeamSize || !slices.Contains(team, player.ID) {
		return ErrTeam
	}
	var home *plaza
	for _, id := range team {
		one := e.plazaOf(id)
		if one != nil && home != nil && one != home {
			return ErrOtherTeam
		}
		if one != nil {
			home = one
		}
	}
	if home == nil {
		home = &plaza{leader: leader, swaps: map[int64]int{}, board: newBoard(e.random), direction: down, turnAfter: turnAfter, chances: turnChances}
		e.plazas = append(e.plazas, home)
	}
	if len(home.members) >= teamevent.MaxTeam {
		return ErrFull
	}
	home.members = append(home.members, player)
	home.swaps[player.ID] = swapChances
	return nil
}

func (e *Event) renew(now time.Time) {
	if today := dayOf(now); e.day != today {
		e.day, e.round, e.plazas = today, 0, nil
	}
}

func (e *Event) playing(id int64) (*plaza, error) {
	home := e.plazaOf(id)
	if home == nil || e.day != dayOf(e.now()) {
		return nil, ErrNotIn
	}
	if PhaseAt(e.now()) != Playing {
		return nil, ErrNotYet
	}
	return home, nil
}
