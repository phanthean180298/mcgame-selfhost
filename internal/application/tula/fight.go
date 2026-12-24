// Open-sourced by BaoLT

// One second of the field without players: soldiers walk, stop at the first enemy in reach and hit it.
// Towers and bases hit one soldier of the enemy in their reach.
package tula

import "time"

func (f *Field) step(now time.Time) {
	hits := map[*Unit]float64{}
	guarded := map[*Unit]bool{}
	for _, soldier := range f.soldiers {
		if soldier.Dead || soldier.Fought {
			continue
		}
		soldier.walk(now)
		target := f.target(soldier)
		if attacks := target != nil; attacks != soldier.Attacks {
			soldier.stop(now, func() { soldier.Attacks = attacks })
		}
		if target == nil {
			continue
		}
		strength := attack[soldier.Level] * (0.8 + 0.4*f.random())
		switch target.Role {
		case Soldier:
			hits[target] += soldierHit * strength / defence[target.Level]
		case Tower:
			hits[target] += soldierHit * strength
		case Center:
			hits[target] += centerHit * strength
		}
		if target.Role != Soldier && !guarded[target] {
			guarded[target] = true
			hits[soldier] += towerHit / defence[soldier.Level]
		}
	}
	for unit, damage := range hits {
		f.hurt(unit, damage)
	}
}

func (f *Field) hurt(unit *Unit, damage float64) (fell bool) {
	if unit.Dead {
		return false
	}
	unit.changed = true
	if unit.Role == Center {
		f.hp[unit.Side] = max(0, f.hp[unit.Side]-damage)
		return f.hp[unit.Side] == 0
	}
	unit.HP = max(0, unit.HP-damage)
	if unit.HP > 0 {
		return false
	}
	unit.Dead, unit.Fought, unit.Attacks = true, false, false
	if unit.Role == Tower {
		f.fallen[unit.Side]++
	}
	return true
}
