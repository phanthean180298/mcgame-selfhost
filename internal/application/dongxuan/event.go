// "Võ Đài Đông Huyền" (activity 17): invaders attack two arenas on Sunday, 19:00-20:00, level 50 or more, and a sign-up
// costs 300000 silver (activity table and texts of the client). The scripts of npc 1791-1798 set the points, the
// experience, the money, that every tenth blue invader brings ten purple ones and every tenth purple one ten orange
// ones, and what the special blue invaders do. The sign-up time before the start, the number of blue invaders, how soon
// one is replaced and who fights beside them are set here. The prize at the end has no amounts in the original, so none
// is paid.
package dongxuan

import (
	"cmp"
	"errors"
	"slices"
	"sync"
	"time"

	"mcgame-server/internal/application/outbreak"
	"mcgame-server/internal/gamedata/models"
)

const (
	ActivityID = 17
	MinLevel   = 50
	Fee        = 300000
	Red        = 1
	Blue       = 2

	invaderIDs   = 880000
	bossCount    = 10
	chainLength  = 10
	openMinute   = 18*60 + 50
	startMinute  = 19 * 60
	endMinute    = 20 * 60
	sideBuffTime = 0.084 * float64(time.Hour)
	doubleTime   = 0.1 * float64(time.Hour)
	attackShare  = 1.15
)

const (
	Plain = 1791 + iota
	Doubling
	Rousing
	Triple
	Locking
	Slowing
	Purple
	Orange
)

var Maps = [3]int{0, 529, 530}

var (
	ErrClosed   = errors.New("arena not open")
	ErrLevel    = errors.New("level too low")
	ErrSigned   = errors.New("already signed up")
	ErrNoSignUp = errors.New("not signed up")
	ErrNotYet   = errors.New("invaders not there yet")
	ErrLocked   = errors.New("purple and orange invaders are locked for this side")
)

type Phase int

const (
	Closed Phase = iota
	SignUp
	Fighting
)

type prize struct {
	Exp, Money  float64
	Own, League int
}

var prizes = map[int]prize{
	Plain: {1.2, 0.4, 1, 1}, Doubling: {1.2, 0.4, 1, 1}, Rousing: {1.2, 0.4, 1, 1}, Triple: {1.2, 0.4, 1, 3},
	Locking: {1.2, 0.4, 1, 1}, Slowing: {1.2, 0.4, 1, 1}, Purple: {2.4, 1, 2, 3}, Orange: {4.8, 2, 4, 5},
}

type fighter struct {
	side   int
	score  int
	double time.Time
}

type side struct {
	score, blue, purple    int
	roused, locked, slowed time.Time
}

type Event struct {
	mu       sync.Mutex
	now      func() time.Time
	day      string
	fighters map[int64]*fighter
	sides    [3]side
}

func NewEvent() *Event { return &Event{now: time.Now} }

func PhaseAt(now time.Time) Phase {
	now = now.In(models.GameTimezone)
	minute := now.Hour()*60 + now.Minute()
	switch {
	case now.Weekday() != time.Sunday || minute < openMinute || minute >= endMinute:
		return Closed
	case minute < startMinute:
		return SignUp
	default:
		return Fighting
	}
}

func NewInvaders(spots func(mapID int) [][2]int) *outbreak.Raid {
	groups := []outbreak.Group{}
	for _, mapID := range Maps[Red:] {
		groups = append(groups, outbreak.Group{NPC: Plain, MapID: mapID, Count: 10})
		for npc := Doubling; npc <= Slowing; npc++ {
			groups = append(groups, outbreak.Group{NPC: npc, MapID: mapID, Count: 2})
		}
	}
	return outbreak.NewPlanned(outbreak.Plan{
		Groups: groups, MinLevel: MinLevel, FirstID: invaderIDs, Once: []int{Purple, Orange},
		OpenAt: func(now time.Time) bool { return PhaseAt(now) == Fighting },
	}, spots)
}

func Day(now time.Time) string { return now.In(models.GameTimezone).Format(time.DateOnly) }

func (e *Event) today() {
	if day := Day(e.now()); e.day != day {
		e.day, e.fighters, e.sides = day, map[int64]*fighter{}, [3]side{}
	}
}

func (e *Event) Reserve(id int64, level int) (int, error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.today()
	switch {
	case PhaseAt(e.now()) == Closed:
		return 0, ErrClosed
	case level < MinLevel:
		return 0, ErrLevel
	case e.fighters[id] != nil:
		return 0, ErrSigned
	}
	counts := [3]int{}
	for _, player := range e.fighters {
		counts[player.side]++
	}
	joined := Red
	if counts[Blue] < counts[Red] {
		joined = Blue
	}
	e.fighters[id] = &fighter{side: joined}
	return joined, nil
}

func (e *Event) Cancel(id int64) {
	e.mu.Lock()
	defer e.mu.Unlock()
	delete(e.fighters, id)
}

func (e *Event) Restore(id int64, joined int) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.today()
	if e.fighters[id] == nil && (joined == Red || joined == Blue) {
		e.fighters[id] = &fighter{side: joined}
	}
}

func (e *Event) SideOf(id int64) int {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.today()
	if player := e.fighters[id]; player != nil {
		return player.side
	}
	return 0
}

func (e *Event) MayEnter(id int64) (mapID int, err error) {
	joined := e.SideOf(id)
	switch phase := PhaseAt(e.now()); {
	case phase == Closed:
		return 0, ErrClosed
	case joined == 0:
		return 0, ErrNoSignUp
	case phase == SignUp:
		return 0, ErrNotYet
	}
	return Maps[joined], nil
}

type Force struct {
	Attack float64
	Slowed bool
}

func (e *Event) MayFight(id int64, npc int) (Force, error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.today()
	player := e.fighters[id]
	if player == nil {
		return Force{}, ErrNoSignUp
	}
	now, own := e.now(), e.sides[player.side]
	if (npc == Purple || npc == Orange) && now.Before(own.locked) {
		return Force{}, ErrLocked
	}
	force := Force{Attack: 1, Slowed: now.Before(own.slowed)}
	if now.Before(own.roused) {
		force.Attack = attackShare
	}
	return force, nil
}

type Outcome struct {
	Side       int
	Exp, Money float64
	Summon     int
	Count      int
}

func (e *Event) Won(npc int, roster []int64) (Outcome, bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.today()
	reward, known := prizes[npc]
	if !known || len(roster) == 0 || e.fighters[roster[0]] == nil || PhaseAt(e.now()) != Fighting {
		return Outcome{}, false
	}
	now, result := e.now(), Outcome{Side: e.fighters[roster[0]].side, Exp: reward.Exp, Money: reward.Money}
	own, other := &e.sides[result.Side], &e.sides[Red+Blue-result.Side]
	points := reward.League
	if (npc == Plain || npc == Purple || npc == Orange) && e.allDoubled(roster, now) {
		points *= 2
	}
	own.score += points
	for _, id := range roster {
		if player := e.fighters[id]; player != nil {
			player.score += reward.Own
			if npc == Doubling {
				player.double = now.Add(time.Duration(doubleTime))
			}
		}
	}
	until := now.Add(time.Duration(sideBuffTime))
	switch npc {
	case Rousing:
		own.roused = until
	case Locking:
		other.locked = until
	case Slowing:
		other.slowed = until
	}
	result.Summon = own.chain(npc)
	if result.Summon != 0 {
		result.Count = bossCount
	}
	return result, true
}

func (s *side) chain(npc int) int {
	switch npc {
	case Orange:
		return 0
	case Purple:
		if s.purple++; s.purple >= chainLength {
			s.purple = 0
			return Orange
		}
		return 0
	case Triple:
		s.blue += prizes[Triple].League
	default:
		s.blue++
	}
	if s.blue >= chainLength {
		s.blue = 0
		return Purple
	}
	return 0
}

func (e *Event) allDoubled(roster []int64, now time.Time) bool {
	return !slices.ContainsFunc(roster, func(id int64) bool {
		player := e.fighters[id]
		return player == nil || !now.Before(player.double)
	})
}

type Standing struct {
	ID    int64
	Side  int
	Score int
}

func (e *Event) Scores() (red, blue int, standings []Standing) {
	e.mu.Lock()
	defer e.mu.Unlock()
	for id, player := range e.fighters {
		standings = append(standings, Standing{ID: id, Side: player.side, Score: player.score})
	}
	slices.SortFunc(standings, func(a, b Standing) int {
		return cmp.Or(cmp.Compare(b.Score, a.Score), cmp.Compare(a.ID, b.ID))
	})
	return e.sides[Red].score, e.sides[Blue].score, standings
}

func (e *Event) Left() time.Duration {
	now := e.now().In(models.GameTimezone)
	end := time.Date(now.Year(), now.Month(), now.Day(), endMinute/60, 0, 0, 0, models.GameTimezone)
	return max(end.Sub(now), 0)
}
