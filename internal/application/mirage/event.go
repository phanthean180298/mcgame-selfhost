// Open-sourced by BaoLT

// "Ảo Cảnh Tầm Bảo" (activity 38): a race through twenty floors. The start at 14:30 is the text of the
// client's own guides in the waiting rooms, the prizes by place are the item texts. The day is not in the
// data: it is held on the Sundays between those of the stone event, which has the same hours. Floors and
// runners live in memory, the prize is saved when floor 20 is reached.
package mirage

import (
	"errors"
	"math/rand/v2"
	"sync"
	"time"

	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/gamedata/models"
)

const (
	ActivityID  = 38
	MinLevel    = 50
	firstRoom   = 535
	rooms       = 3
	fortnight   = 14 * 24 * time.Hour
	charmFloors = 12
)

type Phase int

const (
	Closed Phase = iota
	Entry
	Playing
	Finished
)

var (
	ErrClosed = errors.New("event not open")
	ErrLevel  = errors.New("level too low")
	ErrNotIn  = errors.New("not in the event")
	ErrNotYet = errors.New("race not running")
	ErrGone   = errors.New("nothing there")
	ErrBusy   = errors.New("already taken by another player")
)

type runner struct {
	teamevent.Player
	floor   int
	place   int
	reached time.Time
	double  bool
}

type Event struct {
	mu      sync.Mutex
	now     func() time.Time
	random  func(int) int
	spots   func(mapID int) [][2]int
	day     string
	floors  [Floors + 1]*floor
	runners map[int64]*runner
	arrived []*runner
}

func NewEvent(spots func(mapID int) [][2]int) *Event {
	return &Event{now: time.Now, random: rand.IntN, spots: spots, runners: map[int64]*runner{}}
}

func clock(day time.Time, hour, minute int) time.Time {
	return time.Date(day.Year(), day.Month(), day.Day(), hour, minute, 0, 0, models.GameTimezone)
}

func PhaseAt(now time.Time) Phase {
	now = now.In(models.GameTimezone)
	first := time.Date(2026, 12, 20, 0, 0, 0, 0, models.GameTimezone)
	switch {
	case now.Weekday() != time.Sunday || clock(now, 0, 0).Sub(first)%fortnight != 0 || now.Before(clock(now, 14, 0)):
		return Closed
	case now.Before(clock(now, 14, 30)):
		return Entry
	case now.Before(clock(now, 15, 30)):
		return Playing
	default:
		return Finished
	}
}

func Shown(now time.Time) bool { return PhaseAt(now) != Closed }

func IsRoom(mapID int) bool { return mapID >= firstRoom && mapID < firstRoom+rooms }

func dayOf(now time.Time) string { return now.In(models.GameTimezone).Format(time.DateOnly) }

func (e *Event) Left() time.Duration {
	now := e.now().In(models.GameTimezone)
	return clock(now, 15, 30).Sub(now)
}

func (e *Event) Room(room, level int) (mapID int, err error) {
	if phase := PhaseAt(e.now()); phase != Entry && phase != Playing {
		return 0, ErrClosed
	}
	if level < MinLevel {
		return 0, ErrLevel
	}
	if room < 1 || room > rooms {
		return 0, ErrGone
	}
	return firstRoom + room - 1, nil
}

func (e *Event) Start(player teamevent.Player, level int) (mapID int, err error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	now := e.now()
	if PhaseAt(now) != Playing {
		return 0, ErrNotYet
	}
	if level < MinLevel {
		return 0, ErrLevel
	}
	if today := dayOf(now); e.day != today {
		e.day, e.runners, e.arrived = today, map[int64]*runner{}, nil
		for number := 1; number <= Floors; number++ {
			e.floors[number] = e.build(number)
		}
	}
	one := e.runners[player.ID]
	if one == nil {
		one = &runner{Player: player, floor: 1}
		e.runners[player.ID] = one
	}
	return MapOf(one.floor), nil
}

func (e *Event) racing(id int64) (*runner, *floor, error) {
	one := e.runners[id]
	switch {
	case one == nil || e.day != dayOf(e.now()):
		return nil, nil, ErrNotIn
	case PhaseAt(e.now()) != Playing:
		return nil, nil, ErrNotYet
	}
	return one, e.floors[one.floor], nil
}

func IsGate(id int) bool { return id > firstGate && id < firstGate+Floors }

func IsThing(id int) bool { return id > firstThing && id < firstThing+(Floors+1)*floorIDs }

type Arrival struct {
	Day   string
	Place int
	Time  time.Time
}

func (e *Event) Climb(id int64, gateID int) (mapID int, arrival *Arrival, err error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	one, _, err := e.racing(id)
	if err != nil {
		return 0, nil, err
	}
	if gateID != firstGate+one.floor || one.floor >= Floors {
		return 0, nil, ErrGone
	}
	one.floor++
	if one.floor == Floors && one.place == 0 {
		e.arrived = append(e.arrived, one)
		one.place, one.reached = len(e.arrived), e.now()
		arrival = &Arrival{Day: e.day, Place: one.place, Time: one.reached}
	}
	return MapOf(one.floor), arrival, nil
}

func (e *Event) Gate(id int64) (gateID, x, y int, ok bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	one, on, err := e.racing(id)
	if err != nil || one.floor >= Floors || len(on.spots) == 0 {
		return 0, 0, 0, false
	}
	return firstGate + one.floor, on.gate[0], on.gate[1], true
}

func (e *Event) Things(id int64) []Thing {
	e.mu.Lock()
	defer e.mu.Unlock()
	_, on, err := e.racing(id)
	if err != nil {
		return nil
	}
	list := []Thing{}
	for _, thing := range on.things {
		if thing.stands() {
			list = append(list, *thing)
		}
	}
	return list
}

func (e *Event) Claim(id int64, thingID int) (Thing, error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	_, on, err := e.racing(id)
	if err != nil {
		return Thing{}, err
	}
	for _, thing := range on.things {
		if thing.ID != thingID || !thing.stands() {
			continue
		}
		if thing.busy {
			return Thing{}, ErrBusy
		}
		thing.busy = true
		return *thing, nil
	}
	return Thing{}, ErrGone
}

func (e *Event) Settle(thingID int, taken bool) (viewers []int64, mapID int) {
	e.mu.Lock()
	defer e.mu.Unlock()
	number := (thingID - firstThing) / floorIDs
	if number < 1 || number > Floors || e.floors[number] == nil {
		return nil, 0
	}
	for _, thing := range e.floors[number].things {
		if thing.ID != thingID {
			continue
		}
		thing.busy = false
		if !taken {
			return nil, 0
		}
		wait := returnTime
		if thing.Chest() {
			wait = chestTime
		}
		thing.back = e.now().Add(wait)
		return e.onFloor(number), MapOf(number)
	}
	return nil, 0
}

func (e *Event) onFloor(number int) []int64 {
	ids := []int64{}
	for id, one := range e.runners {
		if one.floor == number {
			ids = append(ids, id)
		}
	}
	return ids
}

type Standing struct {
	teamevent.Player
	Time time.Time
}

func (e *Event) Rank() []Standing {
	e.mu.Lock()
	defer e.mu.Unlock()
	list := make([]Standing, len(e.arrived))
	for i, one := range e.arrived {
		list[i] = Standing{Player: one.Player, Time: one.reached}
	}
	return list
}
