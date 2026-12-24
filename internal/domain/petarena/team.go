// Open-sourced by BaoLT

// An automatic fight between two teams of pets. Each round everyone alive strikes once, the fastest
// first, at a random living opponent. A fight that is not over after the last round has no winner.
package petarena

import (
	"sort"

	"mcgame-server/internal/domain/pet"
)

type TeamResult int

const (
	TeamNotOver TeamResult = iota
	TeamWon
	TeamLost
)

type fighter struct {
	pet   *pet.Pet
	stats map[string]int
	hp    int
	home  bool
}

func (s *BattleSimulator) SimulateTeams(home, away []*pet.Pet, maxRounds int) TeamResult {
	all := make([]*fighter, 0, len(home)+len(away))
	for i, member := range append(append([]*pet.Pet{}, home...), away...) {
		all = append(all, &fighter{pet: member, stats: member.GetCombatStats(), hp: member.MaxHP, home: i < len(home)})
	}
	s.rng.Shuffle(len(all), func(i, j int) { all[i], all[j] = all[j], all[i] })
	sort.SliceStable(all, func(i, j int) bool { return all[i].stats["speed"] > all[j].stats["speed"] })
	for round := 0; round < maxRounds; round++ {
		for _, striker := range all {
			if striker.hp <= 0 {
				continue
			}
			targets := opponents(all, striker.home)
			if len(targets) == 0 {
				break
			}
			target := targets[s.rng.Intn(len(targets))]
			damage, _, _ := s.calculateDamage(striker.stats, target.stats, striker.pet)
			target.hp -= damage
		}
		if len(opponents(all, true)) == 0 {
			return TeamWon
		}
		if len(opponents(all, false)) == 0 {
			return TeamLost
		}
	}
	return TeamNotOver
}

func opponents(all []*fighter, home bool) []*fighter {
	alive := []*fighter{}
	for _, one := range all {
		if one.home != home && one.hp > 0 {
			alive = append(alive, one)
		}
	}
	return alive
}

func criticalPermille(stats map[string]int, owner *pet.Pet) int {
	if owner.Property["_permille_v2"] == true {
		return stats["critical"]
	}
	return stats["critical"] * 10
}
