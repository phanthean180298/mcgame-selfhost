// "Boss Thế Giới": Hydra stands on map 3 on Monday, Wednesday and Friday, 14:30-15:00, for players of level 50 or more
// (activity table of the client). Everyone fights the same boss alone and all damage comes off one life. The prices,
// chances and steps of cheering and the 10 gold for fighting again at once are the texts of the client. The life of the
// boss and the size of the prizes have no source and are set here.
package worldboss

import (
	"cmp"
	"errors"
	"math/rand/v2"
	"slices"
	"sync"
	"time"

	"mcgame-server/internal/gamedata/models"
)

const (
	MapID     = 3
	Hydra     = 1255
	BossLevel = 100
	Lives     = 20
	MinLevel  = 50
	RelieveBy = 10
	RestTime  = 25 * time.Second
	MaxCheer  = 5
	CheerGold = 2
	CheerCoin = 250000

	startMinute = 14*60 + 30
	endMinute   = 15 * 60
	cheerStep   = 20
	shownRanks  = 10
)

var cheerChance = [MaxCheer]int{100, 85, 65, 45, 25}

var (
	ErrClosed   = errors.New("no world boss now")
	ErrLevel    = errors.New("level too low")
	ErrOutside  = errors.New("not at the world boss")
	ErrResting  = errors.New("still resting")
	ErrFighting = errors.New("already fighting")
	ErrMaxCheer = errors.New("cheer is at its highest")
)

type Score struct {
	ID    int64
	Name  string
	Class int
	Hurt  int64
}

type guest struct {
	Score
	cheer    int
	auto     bool
	fighting bool
	ready    time.Time
}

type View struct {
	Left            time.Duration
	Auto            bool
	HP, MaxHP       int64
	Cheer, Online   int
	Global, Class   []Score
	Rank, ClassRank int
	Hurt            int64
}

type Event struct {
	mu      sync.Mutex
	now     func() time.Time
	random  func(int) int
	life    func() int64
	open    bool
	hp, max int64
	guests  map[int64]*guest
	inside  map[int64]bool
}

func NewEvent(life func() int64) *Event {
	return &Event{now: time.Now, random: rand.IntN, life: life, guests: map[int64]*guest{}, inside: map[int64]bool{}}
}

func OpenAt(now time.Time) bool {
	now = now.In(models.GameTimezone)
	minute := now.Hour()*60 + now.Minute()
	day := now.Weekday()
	return (day == time.Monday || day == time.Wednesday || day == time.Friday) && minute >= startMinute && minute < endMinute
}

func (e *Event) Open() bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.open
}

func (e *Event) Enter(id int64, name string, class, level int) error {
	e.mu.Lock()
	defer e.mu.Unlock()
	if !e.open {
		return ErrClosed
	}
	if level < MinLevel {
		return ErrLevel
	}
	if e.guests[id] == nil {
		e.guests[id] = &guest{Score: Score{ID: id, Name: name, Class: class}}
	}
	e.guests[id].fighting = false
	e.inside[id] = true
	return nil
}

func (e *Event) Leave(id int64) {
	e.mu.Lock()
	defer e.mu.Unlock()
	delete(e.inside, id)
}

func (e *Event) Inside() []int64 {
	e.mu.Lock()
	defer e.mu.Unlock()
	ids := make([]int64, 0, len(e.inside))
	for id := range e.inside {
		ids = append(ids, id)
	}
	return ids
}

func (e *Event) IsInside(id int64) bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.inside[id]
}

func (e *Event) member(id int64) (*guest, error) {
	if !e.open {
		return nil, ErrClosed
	}
	if !e.inside[id] {
		return nil, ErrOutside
	}
	return e.guests[id], nil
}

func (e *Event) SetAuto(id int64, auto bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if member, err := e.member(id); err == nil {
		member.auto = auto
	}
}

func (e *Event) StartFight(id int64) (hp, maxHP int64, attack float64, err error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	member, err := e.member(id)
	switch {
	case err != nil:
		return 0, 0, 0, err
	case member.fighting:
		return 0, 0, 0, ErrFighting
	case e.now().Before(member.ready):
		return 0, 0, 0, ErrResting
	}
	member.fighting = true
	return e.hp, e.max, 1 + float64(member.cheer*cheerStep)/100, nil
}

func (e *Event) EndFight(id int64, hurt int64) (hp int64, killed bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	member := e.guests[id]
	if member == nil || !member.fighting {
		return e.hp, false
	}
	member.fighting, member.ready = false, e.now().Add(RestTime)
	if !e.open || e.hp <= 0 {
		return e.hp, false
	}
	hurt = min(max(hurt, 0), e.hp)
	member.Hurt += hurt
	e.hp -= hurt
	return e.hp, e.hp == 0
}

func (e *Event) CanRelieve(id int64) error {
	e.mu.Lock()
	defer e.mu.Unlock()
	member, err := e.member(id)
	if err == nil && member.fighting {
		return ErrFighting
	}
	return err
}

func (e *Event) Relieve(id int64) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if member := e.guests[id]; member != nil {
		member.ready = time.Time{}
	}
}

func (e *Event) CanCheer(id int64) error {
	e.mu.Lock()
	defer e.mu.Unlock()
	member, err := e.member(id)
	if err == nil && member.cheer >= MaxCheer {
		return ErrMaxCheer
	}
	return err
}

func (e *Event) Cheer(id int64) (level int, raised bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	member := e.guests[id]
	if member == nil || member.cheer >= MaxCheer {
		return MaxCheer, false
	}
	if e.random(100) < cheerChance[member.cheer] {
		member.cheer++
		return member.cheer, true
	}
	return member.cheer, false
}

func (e *Event) ranking() []Score {
	scores := []Score{}
	for _, member := range e.guests {
		if member.Hurt > 0 {
			scores = append(scores, member.Score)
		}
	}
	slices.SortFunc(scores, func(a, b Score) int {
		return cmp.Or(cmp.Compare(b.Hurt, a.Hurt), cmp.Compare(a.ID, b.ID))
	})
	return scores
}

func place(scores []Score, id int64) int {
	return slices.IndexFunc(scores, func(s Score) bool { return s.ID == id }) + 1
}

func (e *Event) ViewOf(id int64) (View, bool) {
	e.mu.Lock()
	defer e.mu.Unlock()
	member := e.guests[id]
	if member == nil {
		return View{}, false
	}
	global := e.ranking()
	class := []Score{}
	for _, score := range global {
		if score.Class == member.Class {
			class = append(class, score)
		}
	}
	now := e.now().In(models.GameTimezone)
	end := time.Date(now.Year(), now.Month(), now.Day(), endMinute/60, endMinute%60, 0, 0, models.GameTimezone)
	return View{
		Left: max(end.Sub(now), 0), Auto: member.auto, HP: e.hp, MaxHP: e.max, Cheer: member.cheer, Online: len(e.inside),
		Global: global[:min(len(global), shownRanks)], Class: class[:min(len(class), shownRanks)],
		Rank: place(global, id), ClassRank: place(class, id), Hurt: member.Hurt,
	}, true
}
