// "Bảo Vệ Vô Ưu": pirates raid seven maps from Sunday to Thursday, 19:00-20:00, for players of level 30 or more
// (hours, maps and level from the activity table of the client). The scripts of npc 50 and 51 set what a win pays and
// that every tenth pirate beaten brings their chief to map 15. How many pirates stand on a map, how soon a beaten one
// is replaced and how long the chief stays are set here. The same rules move the soldiers of horde.go, so what differs
// between the two events is kept in a Plan.
package outbreak

import (
	"errors"
	"math/rand/v2"
	"slices"
	"sync"
	"time"

	"mcgame-server/internal/gamedata/models"
)

const (
	Pirate   = 50
	Chief    = 51
	MinLevel = 30

	chiefMap    = 15
	chiefEvery  = 10
	perMap      = 8
	returnTime  = time.Minute
	idRange     = 10000
	raidIDs     = 850000
	startHour   = 19
	lastWeekday = time.Thursday
)

var Maps = []int{11, 12, 13, 15, 25, 32, 39}

var (
	ErrClosed = errors.New("no raid now")
	ErrLevel  = errors.New("level too low")
	ErrGone   = errors.New("monster is gone")
	ErrBusy   = errors.New("monster is fighting")
)

type Reward struct {
	Battles, Medal, Chance, MedalLevel int
}

var rewards = map[int]Reward{
	Pirate: {Battles: 5, Medal: 350, Chance: 2, MedalLevel: 80},
	Chief:  {Battles: 12, Medal: 306, Chance: 10, MedalLevel: 80},
}

var squads = map[int][]int{
	Pirate:  {21, 21, 21},
	Chief:   {22, 21, 21, 21, 21},
	Soldier: {1363, 1364, 1365, 1368, 1370},
	Veteran: {1366, 1372, 1373, 1374, 1375},
	Elite:   {1454, 1455, 1456, 1457, 1459, 1460},
}

func RewardOf(npc int) Reward { return rewards[npc] }

func SquadOf(npc int) []int { return slices.Clone(squads[npc]) }

func (r Reward) MedalFor(level int, random func(int) int) int {
	if level < r.MedalLevel || random(100) >= r.Chance {
		return 0
	}
	return r.Medal
}

type Monster struct {
	ID, NPC, MapID, X, Y int
	busy                 bool
	back                 time.Time
}

type Group struct{ NPC, MapID, Count int }

type Plan struct {
	Groups   []Group
	MinLevel int
	FirstID  int
	OpenAt   func(time.Time) bool
}

type Raid struct {
	plan     Plan
	mu       sync.Mutex
	now      func() time.Time
	random   func(int) int
	spots    func(mapID int) [][2]int
	monsters []*Monster
	next     int
	beaten   int
}

func NewRaid(spots func(mapID int) [][2]int) *Raid {
	groups := make([]Group, 0, len(Maps))
	for _, mapID := range Maps {
		groups = append(groups, Group{NPC: Pirate, MapID: mapID, Count: perMap})
	}
	return newRaid(Plan{Groups: groups, MinLevel: MinLevel, FirstID: raidIDs, OpenAt: OpenAt}, spots)
}

func newRaid(plan Plan, spots func(mapID int) [][2]int) *Raid {
	return &Raid{plan: plan, now: time.Now, random: rand.IntN, spots: spots}
}

func (r *Raid) MinLevel() int { return r.plan.MinLevel }

func OpenAt(now time.Time) bool {
	now = now.In(models.GameTimezone)
	return now.Weekday() <= lastWeekday && now.Hour() == startHour
}

func (r *Raid) Has(id int) bool { return id >= r.plan.FirstID && id < r.plan.FirstID+idRange }

func (r *Raid) On(mapID int) []Monster {
	r.mu.Lock()
	defer r.mu.Unlock()
	standing := []Monster{}
	for _, monster := range r.monsters {
		if monster.MapID == mapID && monster.back.IsZero() {
			standing = append(standing, *monster)
		}
	}
	return standing
}

func (r *Raid) Claim(mapID, id, level int) (Monster, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if !r.plan.OpenAt(r.now()) {
		return Monster{}, ErrClosed
	}
	if level < r.plan.MinLevel {
		return Monster{}, ErrLevel
	}
	for _, monster := range r.monsters {
		if monster.ID != id || monster.MapID != mapID || !monster.back.IsZero() {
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

func (r *Raid) Settle(id int, beaten bool) (gone bool, chief *Monster) {
	r.mu.Lock()
	defer r.mu.Unlock()
	at := slices.IndexFunc(r.monsters, func(m *Monster) bool { return m.ID == id })
	if at < 0 {
		return false, nil
	}
	monster := r.monsters[at]
	monster.busy = false
	if !beaten {
		return false, nil
	}
	if monster.NPC == Chief {
		r.monsters = slices.Delete(r.monsters, at, at+1)
		return true, nil
	}
	monster.back = r.now().Add(returnTime)
	if monster.NPC != Pirate {
		return true, nil
	}
	r.beaten++
	if r.beaten < chiefEvery || !r.plan.OpenAt(r.now()) {
		return true, nil
	}
	r.beaten = 0
	if arrived := r.add(Chief, chiefMap); arrived != nil {
		shown := *arrived
		return true, &shown
	}
	return true, nil
}

func (r *Raid) place(monster *Monster) bool {
	free := [][2]int{}
	for _, spot := range r.spots(monster.MapID) {
		taken := slices.ContainsFunc(r.monsters, func(m *Monster) bool {
			return m.MapID == monster.MapID && m.back.IsZero() && m.X == spot[0] && m.Y == spot[1]
		})
		if !taken {
			free = append(free, spot)
		}
	}
	if len(free) == 0 {
		return false
	}
	spot := free[r.random(len(free))]
	monster.X, monster.Y, monster.back = spot[0], spot[1], time.Time{}
	return true
}

func (r *Raid) add(npc, mapID int) *Monster {
	monster := &Monster{ID: r.plan.FirstID + r.next, NPC: npc, MapID: mapID}
	if !r.place(monster) {
		return nil
	}
	r.next = (r.next + 1) % idRange
	r.monsters = append(r.monsters, monster)
	return monster
}
