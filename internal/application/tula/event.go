// Open-sourced by BaoLT

// "Chiến Trường Tula" (activity 44, map 78) by the client's own guide: Saturday, players from level 80 come
// in from 15:30, are split into two sides by level at 16:00 and fight until one base falls or 18:00. A
// soldier gives its killer 1 point, a tower 20. A side has the points of its players and 1 for each player
// beaten. The guide's two lines of sixty players are one field here, since there is one server.
package tula

import (
	"cmp"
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
	ActivityID  = 44
	MapID       = 78
	MinLevel    = 80
	maxPlayers  = 120
	entryTime   = 30 * time.Minute
	waveTime    = 3 * time.Minute
	soldierGain = 1
	towerGain   = 20
	towerWin    = towerHP / 5
	centerWin   = CenterHP / 200
	pixels      = 10
	attackReach = 1000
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
	ErrFull   = errors.New("field is full")
	ErrNotIn  = errors.New("not in the event")
	ErrNotYet = errors.New("battle not running")
	ErrGone   = errors.New("unit not on the field")
	ErrOwn    = errors.New("unit of the own side")
	ErrBusy   = errors.New("unit is being fought")
	ErrFar    = errors.New("unit too far away")
)

type fighter struct {
	teamevent.Player
	level int
	side  int
	score int
	pvp   int
	shown bool
}

type Event struct {
	mu      sync.Mutex
	now     func() time.Time
	random  func() float64
	day     string
	players []*fighter
	field   *Field
	waves   int
	bonus   [3]int
	winner  int
}

func NewEvent() *Event {
	return &Event{now: time.Now, random: rand.Float64}
}

func clock(day time.Time, hour, minute int) time.Time {
	return time.Date(day.Year(), day.Month(), day.Day(), hour, minute, 0, 0, models.GameTimezone)
}

func PhaseAt(now time.Time) Phase {
	session, opened := eventplan.Last(eventplan.Tula, now)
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

func (e *Event) playing() bool { return e.winner == 0 && e.field != nil && PhaseAt(e.now()) == Playing }

func (e *Event) find(id int64) *fighter {
	for _, player := range e.players {
		if player.ID == id {
			return player
		}
	}
	return nil
}

func (e *Event) Enter(player teamevent.Player, level int) error {
	e.mu.Lock()
	defer e.mu.Unlock()
	now := e.now()
	if phase := PhaseAt(now); phase != Entry && phase != Playing {
		return ErrClosed
	}
	e.open(now)
	if e.winner != 0 {
		return ErrClosed
	}
	if e.find(player.ID) != nil {
		return nil
	}
	if level < MinLevel {
		return ErrLevel
	}
	if len(e.players) >= maxPlayers {
		return ErrFull
	}
	joined := &fighter{Player: player, level: level}
	if e.field != nil {
		joined.side = e.smallerSide()
	}
	e.players = append(e.players, joined)
	return nil
}

func (e *Event) open(now time.Time) {
	if today := dayOf(now); e.day != today {
		e.day, e.players, e.field, e.waves, e.bonus, e.winner = today, nil, nil, 0, [3]int{}, 0
	}
}

func (e *Event) smallerSide() int {
	counts := [3]int{}
	for _, player := range e.players {
		counts[player.side]++
	}
	if counts[Demons] < counts[Alliance] {
		return Demons
	}
	return Alliance
}

func (e *Event) split() {
	order := slices.Clone(e.players)
	slices.SortStableFunc(order, func(a, b *fighter) int { return cmp.Compare(b.level, a.level) })
	for i, player := range order {
		player.side = Alliance
		if i%4 == 1 || i%4 == 2 {
			player.side = Demons
		}
	}
}

func (e *Event) Side(id int64) int {
	e.mu.Lock()
	defer e.mu.Unlock()
	if player := e.find(id); player != nil && e.day == dayOf(e.now()) {
		return player.side
	}
	return 0
}

func (e *Event) MayAttack(attacker, target int64) bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	one, other := e.find(attacker), e.find(target)
	return e.playing() && one != nil && other != nil && one.side != other.side
}

func (e *Event) Beaten(winner, loser int64) {
	e.mu.Lock()
	defer e.mu.Unlock()
	one, other := e.find(winner), e.find(loser)
	if !e.playing() || one == nil || other == nil || one.side == other.side {
		return
	}
	one.pvp++
	e.bonus[one.side]++
}

func (e *Event) Challenge(id int64, unitID, x, y int) (unit Unit, data map[string]interface{}, err error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	player := e.find(id)
	if player == nil || e.day != dayOf(e.now()) {
		return Unit{}, nil, ErrNotIn
	}
	if !e.playing() {
		return Unit{}, nil, ErrNotYet
	}
	found := e.field.find(unitID)
	switch {
	case found == nil:
		return Unit{}, nil, ErrGone
	case found.Side == player.side:
		return Unit{}, nil, ErrOwn
	case found.Fought:
		return Unit{}, nil, ErrBusy
	}
	if found.Role == Soldier && !found.stands() {
		found.walk(e.now())
	}
	dx, dy := found.X*pixels-float64(x), found.Y*pixels-float64(y)
	if dx*dx+dy*dy > attackReach*attackReach {
		return Unit{}, nil, ErrFar
	}
	if found.Role == Soldier {
		found.stop(e.now(), func() { found.Fought = true })
	}
	return *found, unitData(found), nil
}

func (e *Event) Fought(id int64, unitID int, won bool) (role Role, data map[string]interface{}) {
	e.mu.Lock()
	defer e.mu.Unlock()
	player := e.find(id)
	if player == nil || e.field == nil {
		return Soldier, nil
	}
	unit := e.field.find(unitID)
	if unit == nil {
		return Soldier, nil
	}
	if unit.Role == Soldier {
		unit.Fought, unit.since, unit.changed = false, e.now(), true
	}
	if !won || !e.playing() {
		return unit.Role, unitData(unit)
	}
	switch unit.Role {
	case Soldier:
		e.field.hurt(unit, unit.HP)
		player.score += soldierGain
	case Tower:
		if e.field.hurt(unit, towerWin) {
			player.score += towerGain
		}
	case Center:
		e.field.hurt(unit, centerWin)
		return Center, map[string]interface{}{"group": unit.Side, "lefthp": e.field.hp[unit.Side]}
	}
	return unit.Role, unitData(unit)
}
