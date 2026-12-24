// Open-sourced by BaoLT

// The field of "Chiến Trường Tula": three lanes, two towers and one base per lane for each side, and a
// squad of five per lane every three minutes. Places, the walking speed, the strength per level and the HP
// of the base are the client's own numbers, one unit is ten pixels. Side 1 (Liên quân) walks to the right.
// HP of soldiers and towers, the damage and the level steps are not in the client and are set here.
package tula

import (
	"time"
)

const (
	Alliance = 1
	Demons   = 2

	lanes       = 3
	squad       = 5
	CenterHP    = 100000000
	soldierHP   = 1000
	towerHP     = 30000
	soldierHit  = 100
	towerHit    = 100
	centerHit   = 25000
	reach       = 6.0
	walkSpeed   = 4.08
	firstUnitID = 810001
	meetGap     = 4.0
)

type Role int

const (
	Soldier Role = iota
	Tower
	Center
)

var (
	laneY       = [3][lanes]float64{{}, {40, 150, 265}, {40, 150, 265}}
	squadX      = [3][squad]float64{{}, {130, 130, 130, 125, 125}, {490, 490, 490, 495, 495}}
	squadY      = [squad]float64{-2, 0, 2, -1, 1}
	towerX      = [3][2]float64{{}, {255, 165}, {355, 445}}
	centerX     = [3]float64{0, 85, 525}
	towerKinds  = [3][2]int{{}, {2145, 2155}, {2148, 2156}}
	centerKinds = [3]int{0, 2152, 2151}
	healKinds   = [3]int{0, 2153, 2154}
	front       = [3][3]int{{}, {2146, 2157, 2158}, {2149, 2160, 2161}}
	back        = [3][3]int{{}, {2147, 2147, 2159}, {2150, 2150, 2162}}
	attack      = [3]float64{1, 1.3, 1.6}
	defence     = [3]float64{1, 1.5, 2.5}
	levelSteps  = [2]int{2, 4}
)

type Unit struct {
	ID      int
	Kind    int
	Role    Role
	Side    int
	Lane    int
	Place   int
	Level   int
	HP      float64
	Max     float64
	X, Y    float64
	Dead    bool
	Fought  bool
	Attacks bool
	walked  time.Duration
	since   time.Time
	changed bool
}

type Field struct {
	soldiers []*Unit
	towers   []*Unit
	centers  []*Unit
	hp       [3]float64
	fallen   [3]int
	nextID   int
	random   func() float64
}

func newField(random func() float64) *Field {
	field := &Field{nextID: firstUnitID, random: random, hp: [3]float64{0, CenterHP, CenterHP}}
	for _, side := range []int{Alliance, Demons} {
		for lane := range lanes {
			for place := range 2 {
				field.towers = append(field.towers, field.unit(Unit{Kind: towerKinds[side][place], Role: Tower, Side: side, Lane: lane, Place: place, HP: towerHP, Max: towerHP, X: towerX[side][place]}))
			}
			field.centers = append(field.centers, field.unit(Unit{Kind: centerKinds[side], Role: Center, Side: side, Lane: lane, HP: CenterHP, Max: CenterHP, X: centerX[side]}))
		}
	}
	return field
}

func (f *Field) unit(unit Unit) *Unit {
	unit.ID = f.nextID
	unit.Y = laneY[unit.Side][unit.Lane]
	f.nextID++
	return &unit
}

func enemyOf(side int) int { return Alliance + Demons - side }

func (f *Field) level(side int) int {
	level := 0
	for _, step := range levelSteps {
		if f.fallen[enemyOf(side)] >= step {
			level++
		}
	}
	return level
}

func (f *Field) wave(now time.Time) (sent [3][]*Unit) {
	living := make([]*Unit, 0, len(f.soldiers)+2*lanes*squad)
	for _, unit := range f.soldiers {
		if !unit.Dead {
			living = append(living, unit)
		}
	}
	for _, side := range []int{Alliance, Demons} {
		level := f.level(side)
		for lane := range lanes {
			for place := range squad {
				kind := front[side][level]
				if place >= lanes {
					kind = back[side][level]
				}
				unit := f.unit(Unit{Kind: kind, Side: side, Lane: lane, Place: place, Level: level, HP: soldierHP, Max: soldierHP, X: squadX[side][place], since: now})
				unit.Y += squadY[place]
				sent[side] = append(sent[side], unit)
			}
		}
		living = append(living, sent[side]...)
	}
	f.soldiers = living
	return sent
}

func (f *Field) find(id int) *Unit {
	for _, group := range [][]*Unit{f.soldiers, f.towers, f.centers} {
		for _, unit := range group {
			if unit.ID == id && !unit.Dead {
				return unit
			}
		}
	}
	return nil
}

func (u *Unit) stands() bool { return u.Fought || u.Attacks }

func (u *Unit) moved(now time.Time) time.Duration {
	if u.stands() {
		return u.walked
	}
	return u.walked + now.Sub(u.since)
}

func (u *Unit) stop(now time.Time, set func()) {
	u.walked = u.moved(now)
	set()
	u.since, u.changed = now, true
}

func (u *Unit) walk(now time.Time) {
	distance := walkSpeed * u.moved(now).Seconds()
	if u.Side == Alliance {
		u.X = min(squadX[Alliance][u.Place]+distance, centerX[Demons])
		return
	}
	u.X = max(squadX[Demons][u.Place]-distance, centerX[Alliance])
}

func (u *Unit) ahead(other *Unit) float64 {
	if u.Side == Alliance {
		return other.X - u.X
	}
	return u.X - other.X
}

func (f *Field) target(soldier *Unit) *Unit {
	for _, other := range f.soldiers {
		gap := soldier.ahead(other)
		if other.Side != soldier.Side && other.Lane == soldier.Lane && !other.Dead && !other.Fought && gap <= meetGap && gap >= -meetGap {
			return other
		}
	}
	for _, group := range [][]*Unit{f.towers, f.centers} {
		for _, other := range group {
			gap := soldier.ahead(other)
			if other.Side != soldier.Side && other.Lane == soldier.Lane && !other.Dead && gap <= reach && gap >= -reach {
				return other
			}
		}
	}
	return nil
}
