// Open-sourced by BaoLT

// "Quảng Trường Kỳ Thạch" (activity 41) by the client's own guide: every second Sunday teams of two or
// more from level 50 wait in the hall from 14:00, enter from 14:20 and play from 14:30 to 15:30. Every
// five minutes ten more stones roll towards Kỳ Thạch Bảo Bảo and the event is over for a team whose row
// reaches it. Between two rolls players beat stones or change their colour. How often a player may change
// a colour, how many chests and mines there are and the points of the bags are not in the client and are
// set here. Rows live in memory, awards are saved.
package gemplaza

import (
	"errors"
	"math/rand/v2"
	"slices"
	"sync"
	"time"

	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/gamedata/models"
)

const (
	ActivityID   = 41
	MapID        = 76
	HallID       = 77
	MinLevel     = 50
	RoundTime    = 5 * time.Minute
	rounds       = 12
	changesRound = 3
	fortnight    = 14 * 24 * time.Hour
	StateOver    = 2
	statePlaying = 1
)

type Phase int

const (
	Closed Phase = iota
	Hall
	Entry
	Playing
	Finished
)

var (
	ErrHall      = errors.New("hall not open")
	ErrClosed    = errors.New("event not open")
	ErrLevel     = errors.New("level too low")
	ErrTeam      = errors.New("team of two needed")
	ErrFull      = errors.New("row has all its players")
	ErrOtherTeam = errors.New("already plays with another team")
	ErrNotIn     = errors.New("not in the event")
	ErrNotYet    = errors.New("operations not started")
	ErrOver      = errors.New("game over for the team")
	ErrGone      = errors.New("stone not in the row")
	ErrBusy      = errors.New("stone is being fought")
	ErrNoChanges = errors.New("no colour changes left")
	ErrColor     = errors.New("colour not known")
)

type Player = teamevent.Player

type team struct {
	leader  Player
	members []Player
	changes map[int64]int
	row     *Row
	points  Points
	over    bool
}

func (t *team) has(id int64) bool {
	return slices.ContainsFunc(t.members, func(member Player) bool { return member.ID == id })
}

func (t *team) ids() []int64 {
	ids := make([]int64, len(t.members))
	for i, member := range t.members {
		ids[i] = member.ID
	}
	return ids
}

type Event struct {
	mu     sync.Mutex
	now    func() time.Time
	random func(int) int
	day    string
	round  int
	teams  []*team
}

func NewEvent() *Event {
	return &Event{now: time.Now, random: rand.IntN}
}

func clock(day time.Time, hour, minute int) time.Time {
	return time.Date(day.Year(), day.Month(), day.Day(), hour, minute, 0, 0, models.GameTimezone)
}

func eventDay(now time.Time) bool {
	first := time.Date(2026, 12, 27, 0, 0, 0, 0, models.GameTimezone)
	return now.Weekday() == time.Sunday && clock(now, 0, 0).Sub(first)%fortnight == 0
}

func PhaseAt(now time.Time) Phase {
	now = now.In(models.GameTimezone)
	switch {
	case !eventDay(now) || now.Before(clock(now, 14, 0)):
		return Closed
	case now.Before(clock(now, 14, 20)):
		return Hall
	case now.Before(clock(now, 14, 30)):
		return Entry
	case now.Before(clock(now, 15, 30)):
		return Playing
	default:
		return Finished
	}
}

func Shown(now time.Time) bool { return PhaseAt(now) != Closed }

func dayOf(now time.Time) string { return now.In(models.GameTimezone).Format(time.DateOnly) }

func (e *Event) HallOpen() bool { return Shown(e.now()) }

func (e *Event) teamOf(id int64) *team {
	for _, one := range e.teams {
		if one.has(id) {
			return one
		}
	}
	return nil
}

func (e *Event) Enter(player Player, level int, leader Player, group []int64) error {
	e.mu.Lock()
	defer e.mu.Unlock()
	now := e.now()
	if phase := PhaseAt(now); phase != Entry && phase != Playing {
		return ErrClosed
	}
	if today := dayOf(now); e.day != today {
		e.day, e.round, e.teams = today, 0, nil
	}
	if own := e.teamOf(player.ID); own != nil {
		if own.over {
			return ErrOver
		}
		return nil
	}
	if level < MinLevel {
		return ErrLevel
	}
	if len(group) < teamevent.TeamSize || !slices.Contains(group, player.ID) {
		return ErrTeam
	}
	var home *team
	for _, id := range group {
		one := e.teamOf(id)
		if one != nil && home != nil && one != home {
			return ErrOtherTeam
		}
		if one != nil {
			home = one
		}
	}
	if home == nil {
		home = &team{leader: leader, changes: map[int64]int{}, row: newRow(e.random)}
		e.teams = append(e.teams, home)
	}
	if home.over {
		return ErrOver
	}
	if len(home.members) >= teamevent.MaxTeam {
		return ErrFull
	}
	home.members = append(home.members, player)
	home.changes[player.ID] = changesRound
	return nil
}

func (e *Event) stone(playerID int64, id int) (*team, int, *Stone, error) {
	home := e.teamOf(playerID)
	switch {
	case home == nil || e.day != dayOf(e.now()):
		return nil, 0, nil, ErrNotIn
	case home.over:
		return nil, 0, nil, ErrOver
	case PhaseAt(e.now()) != Playing:
		return nil, 0, nil, ErrNotYet
	}
	at, stone := home.row.find(id)
	if stone == nil {
		return nil, 0, nil, ErrGone
	}
	if stone.Locked {
		return nil, 0, nil, ErrBusy
	}
	return home, at, stone, nil
}

func (e *Event) Challenge(playerID int64, id int) (kind int, err error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	_, _, stone, err := e.stone(playerID, id)
	if err != nil {
		return 0, err
	}
	if stone.Kind == Chest {
		return 0, ErrGone
	}
	stone.Locked = true
	return stone.Kind, nil
}

func (e *Event) Fought(playerID int64, id int, won bool) (members []int64, beaten bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	home := e.teamOf(playerID)
	if home == nil {
		return nil, false
	}
	at, stone := home.row.find(id)
	if stone == nil {
		return nil, false
	}
	stone.Locked = false
	if !won || home.over || PhaseAt(e.now()) != Playing {
		return nil, false
	}
	points := home.row.beat(at)
	home.points.Total += points
	home.points.Battle += points
	return home.ids(), true
}

func (e *Event) Open(playerID int64, id int) ([]int64, error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	home, _, stone, err := e.stone(playerID, id)
	if err != nil {
		return nil, err
	}
	if stone.Kind != Chest {
		return nil, ErrGone
	}
	stone.Dead = true
	return home.ids(), nil
}

func (e *Event) ChangeColor(playerID int64, id, color int) (members []int64, kind int, err error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if color < 0 || color >= len(colors) {
		return nil, 0, ErrColor
	}
	home, _, stone, err := e.stone(playerID, id)
	if err != nil {
		return nil, 0, err
	}
	if home.changes[playerID] <= 0 {
		return nil, 0, ErrNoChanges
	}
	home.changes[playerID]--
	stone.Kind = colors[color]
	return home.ids(), stone.Kind, nil
}
