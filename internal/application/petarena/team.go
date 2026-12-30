// The team of a pet arena entry. The client opens the places 5 to 9 by level group: two pets from level 35,
// three from 75, four from 95 and five from 115. Pets must be bound, at most five levels above their owner
// and of different kinds, and one of them must be purple or better. A pet that no longer fits stays out.
package petarena

import (
	"context"
	"errors"
	"fmt"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/petarena"
)

const (
	firstPlace     = 5
	lastPlace      = 9
	petLevelsAhead = 5
	noGroup        = -1
	purpleColor    = 3
)

var (
	groupLevels = []int{35, 75, 95, 115, 135, 155}
	groupPets   = []int{2, 3, 4, 5, 5, 5}

	ErrArenaLevel = errors.New("too low for the pet arena")
	ErrArenaPet   = errors.New("pet does not fit the arena team")
	ErrNoPurple   = errors.New("no purple pet in the arena team")
)

func levelGroup(level int) int {
	group := noGroup
	for index, lowest := range groupLevels {
		if level >= lowest {
			group = index
		}
	}
	return group
}

func (s *Service) owner(ctx context.Context, charID int64) (*domainchar.Character, error) {
	if s.charRepo == nil {
		return nil, errors.New("pet arena: characters not configured")
	}
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("pet arena: read owner: %w", err)
	}
	if char == nil {
		return nil, ErrNotEntered
	}
	return char, nil
}

func teamPetIDs(conf map[string]interface{}, places int) []int64 {
	ids := make([]int64, 0, places)
	for place := firstPlace; place < firstPlace+places; place++ {
		entry, _ := conf[fmt.Sprintf("%d", place)].(map[string]interface{})
		if id := petNumber(entry["pid"]); id > 0 {
			ids = append(ids, id)
		}
	}
	return ids
}

func petNumber(raw interface{}) int64 {
	switch number := raw.(type) {
	case float64:
		return int64(number)
	case int64:
		return number
	case int:
		return int64(number)
	}
	return 0
}

func fitsTeam(member *pet.Pet, owner *domainchar.Character, kinds map[int]bool) bool {
	return member != nil && member.CharacterID == owner.ID && member.IsBound() &&
		member.Level <= owner.Level+petLevelsAhead && !kinds[member.TemplateID]
}

func (s *Service) checkTeam(ctx context.Context, owner *domainchar.Character, conf map[string]interface{}) ([]int64, error) {
	group := levelGroup(owner.Level)
	if group == noGroup {
		return nil, ErrArenaLevel
	}
	ids := teamPetIDs(conf, groupPets[group])
	if len(ids) == 0 {
		return nil, ErrNoDuelPet
	}
	kinds, purple := map[int]bool{}, false
	for _, id := range ids {
		member, err := s.petRepo.FindByID(ctx, id)
		if err != nil || !fitsTeam(member, owner, kinds) {
			return nil, ErrArenaPet
		}
		if !s.allows(member) {
			return nil, ErrNotWild
		}
		kinds[member.TemplateID] = true
		purple = purple || pet.ColorByGrowRate(member.GrowRate) >= purpleColor
	}
	if !purple {
		return nil, ErrNoPurple
	}
	return ids, nil
}

func (s *Service) arenaTeam(ctx context.Context, owner *domainchar.Character, conf map[string]interface{}) ([]petarena.Member, error) {
	group := levelGroup(owner.Level)
	if group == noGroup {
		return nil, ErrArenaLevel
	}
	team, kinds := []petarena.Member{}, map[int]bool{}
	for place := firstPlace; place < firstPlace+groupPets[group]; place++ {
		entry, _ := conf[fmt.Sprintf("%d", place)].(map[string]interface{})
		id := petNumber(entry["pid"])
		if id <= 0 {
			continue
		}
		member, err := s.petRepo.FindByID(ctx, id)
		if err != nil || !fitsTeam(member, owner, kinds) || !s.allows(member) {
			continue
		}
		kinds[member.TemplateID] = true
		if s.booster != nil {
			if member, err = s.booster.BoostFighter(ctx, owner.ID, member); err != nil {
				return nil, fmt.Errorf("pet arena: prepare pet: %w", err)
			}
		}
		team = append(team, petarena.Member{Pet: member, Place: place, Orders: petarena.OrdersOf(entry["cmdList"])})
	}
	if len(team) == 0 {
		return nil, ErrNoDuelPet
	}
	return team, nil
}
