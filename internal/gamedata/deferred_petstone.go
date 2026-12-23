// Open-sourced by BaoLT

// Deferred Pet Stone gamedata accessor (feature: petstone).
//
// changePetStoneEnergy refines a skill into an energy stone. The client treats a
// skill with ex_stone_sid > 0 as an active one and any other as passive:
//
//	type 1 (passive) -> one of the stone-only passives, ids 60901 to 60938
//	type 2 (active)  -> a pet skill whose ex_stone_sid names a stronger version
//
// Type 10 and 11 skills are never cast by the player, so they are left out.
//
// PetStoneExSkillPool returns both segments as sorted, de-duplicated id slices so
// the caller can make a deterministic uniform draw. The result is memoised per
// Manager because TBL_SKILL is immutable once LoadAll has run; the build reads only
// through the existing exported GetAllSkills accessor, so no shared cache state is
// touched here. Keying the memo on the Manager pointer keeps test Managers (each
// loaded with its own skill fixture) independent.
package gamedata

import (
	"sort"
	"sync"
)

const (
	firstStonePassive    = 60901
	lastStonePassive     = 60938
	firstUncastSkillType = 10
)

type petStoneExSkillPool struct {
	passive []int
	special []int
}

var (
	petStoneExSkillPoolMu    sync.Mutex
	petStoneExSkillPoolCache = map[*Manager]petStoneExSkillPool{}
)

func (m *Manager) PetStoneExSkillPool() (passive []int, special []int) {
	petStoneExSkillPoolMu.Lock()
	defer petStoneExSkillPoolMu.Unlock()
	pool, ok := petStoneExSkillPoolCache[m]
	if !ok {
		pool = m.buildPetStoneExSkillPool()
		petStoneExSkillPoolCache[m] = pool
	}
	return pool.passive, pool.special
}

func (m *Manager) buildPetStoneExSkillPool() petStoneExSkillPool {
	skills := m.cache.GetAllSkills()
	passiveSet := make(map[int]struct{})
	specialSet := make(map[int]struct{})
	for _, s := range skills {
		if s == nil {
			continue
		}
		id := int(s.ID)
		if id >= firstStonePassive && id <= lastStonePassive {
			passiveSet[id] = struct{}{}
		}
		target := int(s.ExStoneSid)
		if target > 0 && int(s.Type) < firstUncastSkillType && m.cache.GetSkill(target) != nil {
			specialSet[id] = struct{}{}
		}
	}

	return petStoneExSkillPool{
		passive: petStoneSortedKeys(passiveSet),
		special: petStoneSortedKeys(specialSet),
	}
}

func petStoneSortedKeys(set map[int]struct{}) []int {
	out := make([]int, 0, len(set))
	for k := range set {
		out = append(out, k)
	}
	sort.Ints(out)
	return out
}
