// "Bảo Vệ Vô Ưu": pirates raid seven maps from Sunday to Thursday, 19:00-20:00, for players of level 30 or more
// (hours, maps and level from the activity table of the client). The scripts of npc 50 and 51 set what a win pays and
// that every tenth pirate beaten brings their chief to map 15. How many pirates stand on a map, how soon a beaten one
// is replaced and how long the chief stays are set here. The other events with monsters on open maps move by the same
// rules, so what differs between them is kept in a Plan; the monsters named in Once are not replaced.
package outbreak

import (
	"errors"
	"math/rand/v2"
	"slices"
	"sync"
	"time"

	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/domain/rewardbook"
)

const (
	Pirate   = 50
	Chief    = 51
	MinLevel = 30

	chiefMap   = 15
	chiefEvery = 10
	perMap     = 8
	returnTime = time.Minute
	idRange    = 10000
	raidIDs    = 850000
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

var (
	raidFields = []rewardbook.Field{
		rewardbook.Number("battles", "Kinh nghiệm bằng bao nhiêu trận thường", 0, 1000), rewardbook.Medal(),
		rewardbook.Number("chance", "Khả năng ra ấn chương (%)", 0, 100), rewardbook.Number("level", "Ấn chương từ cấp", 1, 200),
	}
	raidRewards = rewardbook.New(rewardbook.Table{
		Key: "outbreak", Group: rewardbook.GroupEvent, Title: "Bảo Vệ Vô Ưu: thắng quái",
		Labels: []string{"Hải Tặc", "Thủ Lĩnh Hải Tặc"}, Fields: raidFields,
		Rows: rewardbook.Rows(raidFields, []float64{5, 350, 2, 80}, []float64{12, 306, 10, 80}),
	})
)

var squads = map[int][]int{
	Pirate:  {21, 21, 21},
	Chief:   {22, 21, 21, 21, 21},
	Soldier: {1363, 1364, 1365, 1368, 1370},
	Veteran: {1366, 1372, 1373, 1374, 1375},
	Elite:   {1454, 1455, 1456, 1457, 1459, 1460},
	Spirit:  {513, 513, 513, 513, 513},
	1679:    {1086, 1087, 1087, 1087, 1087},
	1791:    {1220, 1223, 1223}, 1792: {1220, 1223, 1223}, 1793: {1220, 1223, 1223},
	1794: {1220, 1223, 1223}, 1795: {1220, 1223, 1223}, 1796: {1220, 1223, 1223},
	1797: {1221, 1227, 1227, 1227}, 1798: {1222, 1231, 1231, 1231, 1231},
}

func RewardOf(npc int) Reward {
	at := slices.Index([]int{Pirate, Chief}, npc)
	if at < 0 {
		return Reward{}
	}
	row := raidRewards.Row(at)
	return Reward{Battles: row.Int("battles"), Medal: row.Int("medal"), Chance: row.Int("chance"), MedalLevel: row.Int("level")}
}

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
	Once     []int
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
	return newRaid(Plan{Groups: groups, MinLevel: MinLevel, FirstID: raidIDs, Once: []int{Chief}, OpenAt: OpenAt}, spots)
}

func NewPlanned(plan Plan, spots func(mapID int) [][2]int) *Raid { return newRaid(plan, spots) }

func newRaid(plan Plan, spots func(mapID int) [][2]int) *Raid {
	return &Raid{plan: plan, now: time.Now, random: rand.IntN, spots: spots}
}

func (r *Raid) MinLevel() int { return r.plan.MinLevel }

func OpenAt(now time.Time) bool { return eventplan.Running(eventplan.Pirates, now) }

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
	if slices.Contains(r.plan.Once, monster.NPC) {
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

func (r *Raid) Summon(npc, mapID, count int) []Monster {
	r.mu.Lock()
	defer r.mu.Unlock()
	arrived := []Monster{}
	for range count {
		if monster := r.add(npc, mapID); monster != nil {
			arrived = append(arrived, *monster)
		}
	}
	return arrived
}

func (r *Raid) Clear() []Monster { return r.clear() }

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
