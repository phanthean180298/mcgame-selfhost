// "Đấu Trường Đoạt Bảo" (map 101): on Saturday from 19:00 players of level 40 or more go in and out freely for fifteen
// minutes, then the doors close (texts of npc 47 and of the handbook). Phan on 30 December 2026: who loses is only taken
// out, and is moved off the map right before the prizes appear. So a loser watches until then and has no other loss.
// Chosen here, because the original does not say it: nobody fights before the doors close, the prizes appear ten minutes
// before the end or as soon as one player is left, and an arena with a single player at the closing of the doors is off.
// Every channel has its own arena, because players of two channels cannot meet. Who is away for two minutes is out.
package treasurearena

import (
	"errors"
	"maps"
	"math/rand/v2"
	"slices"
	"sync"
	"time"

	"mcgame-server/internal/domain/eventplan"
)

const (
	MapID       = 101
	MinLevel    = 40
	entryTime   = 15 * time.Minute
	prizeTime   = 10 * time.Minute
	awayTime    = 2 * time.Minute
	fewestAtAll = 2
)

type Phase int

const (
	Closed Phase = iota
	Entry
	Fighting
	Prizes
)

var (
	ErrClosed = errors.New("arena not open")
	ErrLate   = errors.New("doors already closed")
	ErrLevel  = errors.New("level too low")
	ErrGone   = errors.New("chest not there")
	ErrNotIn  = errors.New("not one of those who are left")
)

type fighter struct {
	out      bool
	fighting bool
	won      bool
	seen     time.Time
}

type room struct {
	fighters map[int64]*fighter
	started  bool
	prizes   bool
	shown    bool
	beaten   []int64
	chests   map[int]*Chest
}

type Event struct {
	mu      sync.Mutex
	now     func() time.Time
	spots   func() [][2]int
	shuffle func(int) []int
	rooms   map[int]*room
	leaving map[int64]bool
	nextID  int
}

func NewEvent(spots func() [][2]int) *Event {
	return &Event{now: time.Now, spots: spots, shuffle: rand.Perm, rooms: map[int]*room{}, leaving: map[int64]bool{}}
}

func PhaseAt(now time.Time) Phase {
	session, opened := eventplan.Last(eventplan.TreasureArena, now)
	switch {
	case !opened || !now.Before(session.Close):
		return Closed
	case now.Before(session.Open.Add(entryTime)):
		return Entry
	case now.Before(session.Close.Add(-prizeTime)):
		return Fighting
	default:
		return Prizes
	}
}

func (e *Event) Enter(id int64, level, channel int) error {
	e.mu.Lock()
	defer e.mu.Unlock()
	switch phase := PhaseAt(e.now()); {
	case phase == Closed:
		return ErrClosed
	case phase != Entry:
		return ErrLate
	case level < MinLevel:
		return ErrLevel
	}
	for _, other := range e.rooms {
		delete(other.fighters, id)
	}
	if e.rooms[channel] == nil {
		e.rooms[channel] = &room{fighters: map[int64]*fighter{}, chests: map[int]*Chest{}}
	}
	e.rooms[channel].fighters[id] = &fighter{seen: e.now()}
	delete(e.leaving, id)
	return nil
}

func (e *Event) MayStay(id int64, channel int) bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	place := e.rooms[channel]
	if place == nil || place.fighters[id] == nil || e.leaving[id] || PhaseAt(e.now()) == Closed {
		return false
	}
	return !place.prizes || !place.fighters[id].out
}

func (e *Event) MayAttack(attacker, target int64) bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	if PhaseAt(e.now()) != Fighting {
		return false
	}
	for _, place := range e.rooms {
		if place.stands(attacker) {
			return place.started && !place.prizes && place.stands(target)
		}
	}
	return false
}

func (e *Event) Beaten(_, loser int64) {
	e.mu.Lock()
	defer e.mu.Unlock()
	for _, place := range e.rooms {
		if place.stands(loser) {
			place.fighters[loser].out = true
		}
	}
}

func (r *room) stands(id int64) bool {
	player := r.fighters[id]
	return player != nil && !player.out
}

func (r *room) standing() []int64 {
	ids := []int64{}
	for id := range r.fighters {
		if r.stands(id) {
			ids = append(ids, id)
		}
	}
	slices.Sort(ids)
	return ids
}

func (r *room) losers() []int64 {
	ids := []int64{}
	for id := range r.fighters {
		if !r.stands(id) {
			ids = append(ids, id)
		}
	}
	return ids
}

func (r *room) everyone() []int64 { return slices.Collect(maps.Keys(r.fighters)) }
