// Khắc Văn upgrades of the carve space. A part is one of eight equipment places, a carving one of six in it.
// The table id of a carving is (part+1)*1000 + (carving+1)*100 + level, and that id is what the client stores.
// Carvings open at floors 0/20/40/60/80/100. Among the open carvings of a part no level may lead by more than five.
// Every twenty levels in all raise the master level by one, up to 48.
// The values count only in fights between pets, so BoostFighter adds them to a copy of the pet that fights.
package pet

import (
	"context"
	"errors"
	"fmt"
	"strconv"

	domainpet "mcgame-server/internal/domain/pet"
)

const (
	ppveParts           = 8
	ppveCarvings        = 6
	carveFloorStep      = 20
	carveLeadLimit      = 5
	carveMasterStep     = 20
	carveMasterMaxLevel = 48
)

var (
	ErrCarveInvalid = errors.New("ppve: no such carving")
	ErrCarveLocked  = errors.New("ppve: carving not open yet")
	ErrCarveLead    = errors.New("ppve: carving too far ahead of the others")
	ErrCarveMax     = errors.New("ppve: carving at its highest level")
	ErrCarveKP      = errors.New("ppve: not enough KP")
)

type carveStat struct {
	property string
	name     string
}

var carveProps = map[int]carveStat{
	4:  {"finalAttack", "attack"},
	5:  {"finalMAttack", "magicAttack"},
	6:  {"finalDefence", "defense"},
	7:  {"finalMDefence", "magicDefense"},
	8:  {"finalHit", "hit"},
	9:  {"finalDodge", "dodge"},
	11: {"finalSpeed", "speed"},
	13: {"finalCritical", "critical"},
	31: {"finalResiCritical", "resiCritical"},
}

func carvePart(state *PPVEState, part int) map[string]interface{} {
	levels, _ := state.P[fmt.Sprintf("s%d", part)].(map[string]interface{})
	return levels
}

func carveID(levels map[string]interface{}, carving int) int {
	id, _ := toInt(levels[strconv.Itoa(carving)])
	return id
}

func openCarvings(floor int) int {
	return min(max(floor, 0)/carveFloorStep+1, ppveCarvings)
}

func carveMasterLevel(state *PPVEState) int {
	total := 0
	for part := 0; part < ppveParts; part++ {
		for carving := 0; carving < ppveCarvings; carving++ {
			total += carveID(carvePart(state, part), carving) % 100
		}
	}
	return min(total/carveMasterStep, carveMasterMaxLevel)
}

func (s *PPVEService) LevelUpCarve(ctx context.Context, charID int64, part, carving int) (*PPVEState, error) {
	if part < 0 || part >= ppveParts || carving < 0 || carving >= ppveCarvings || s.gameData == nil {
		return nil, ErrCarveInvalid
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	state, err := s.LoadState(ctx, charID)
	if err != nil {
		return nil, err
	}
	open := openCarvings(state.PPVEFloor)
	if carving >= open {
		return nil, ErrCarveLocked
	}
	levels := carvePart(state, part)
	level := carveID(levels, carving)%100 + 1
	for other := 0; other < open; other++ {
		if other != carving && level-carveID(levels, other)%100 > carveLeadLimit {
			return nil, ErrCarveLead
		}
	}
	id := (part+1)*1000 + (carving+1)*100 + level
	row := s.gameData.GetCarve(id)
	if row == nil {
		return nil, ErrCarveMax
	}
	cost := int(row.Costkp)
	if cost <= 0 || state.KP < cost {
		return nil, ErrCarveKP
	}
	state.KP -= cost
	state.P = withCarving(state.P, part, carving, id)
	state.MasterLevel = carveMasterLevel(state)
	if err := s.saveState(ctx, charID, state); err != nil {
		return nil, err
	}
	return state, nil
}

func withCarving(parts map[string]interface{}, part, carving, id int) map[string]interface{} {
	next := make(map[string]interface{}, len(parts)+1)
	for key, value := range parts {
		next[key] = value
	}
	key := fmt.Sprintf("s%d", part)
	levels := map[string]interface{}{strconv.Itoa(carving): id}
	old, _ := parts[key].(map[string]interface{})
	for place, value := range old {
		if place != strconv.Itoa(carving) {
			levels[place] = value
		}
	}
	next[key] = levels
	return next
}

func (s *PPVEService) payFloor(ctx context.Context, charID int64, floor int) (*PPVEState, int, error) {
	state, err := s.LoadState(ctx, charID)
	if err != nil || s.gameData == nil {
		return state, 0, err
	}
	row := s.gameData.GetCarveAward(floor)
	if row == nil {
		return state, 0, nil
	}
	state.KP += int(row.Award)
	if err := s.saveState(ctx, charID, state); err != nil {
		return state, 0, err
	}
	return state, int(row.ItemID), nil
}

func (s *PPVEService) carveBonuses(state *PPVEState) map[int]float64 {
	sum := map[int]float64{}
	for part := 0; part < ppveParts; part++ {
		for carving := 0; carving < ppveCarvings; carving++ {
			if row := s.gameData.GetCarve(carveID(carvePart(state, part), carving)); row != nil {
				sum[int(row.P)] += row.Pv
			}
		}
	}
	if row := s.gameData.GetCarveMaster(state.MasterLevel); row != nil && state.MasterLevel > 0 {
		sum[int(row.P1)] += row.Pv1
		sum[int(row.P2)] += row.Pv2
		sum[int(row.P3)] += row.Pv3
		sum[int(row.P4)] += row.Pv4
		sum[int(row.P5)] += row.Pv5
	}
	return sum
}

func (s *PPVEService) BoostFighter(ctx context.Context, charID int64, fighter *domainpet.Pet) (*domainpet.Pet, error) {
	if s == nil || s.gameData == nil || fighter == nil {
		return fighter, nil
	}
	state, err := s.LoadState(ctx, charID)
	if err != nil {
		return nil, err
	}
	bonuses := s.carveBonuses(state)
	if len(bonuses) == 0 {
		return fighter, nil
	}
	boosted := *fighter
	boosted.MaxHP += int(bonuses[1])
	boosted.Property = make(map[string]interface{}, len(fighter.Property))
	for key, value := range fighter.Property {
		boosted.Property[key] = value
	}
	stats := fighter.GetCombatStats()
	for prop, stat := range carveProps {
		boosted.Property[stat.property] = float64(stats[stat.name]) + bonuses[prop]
	}
	return &boosted, nil
}
