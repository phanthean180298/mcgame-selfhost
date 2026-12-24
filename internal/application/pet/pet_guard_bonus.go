// Stats of the pet guard, as PetGuardPanel and PetGuardInSidePanel work them out. A pet on one of the four war
// beasts gets the four stats of that beast: the row of its level, raised by the quality of up to five guards.
// The pet on the holy beast in the middle gets all sixteen stats, raised again by the level of the holy beast and
// by the quality of the pet standing on each war beast. A quality counts only for a holy pet carried from level 50.
// The highest HP the panel names (84036.0938) comes out of this formula.
package pet

import (
	"context"
	"strconv"

	domainpet "mcgame-server/internal/domain/pet"
)

const (
	petGuardScale         = 10000
	petGuardGuardsPerSide = 5
)

var (
	petGuardGuardPercent    = [5]float64{0.0016, 0.08, 0.4, 2, 10}
	petGuardStandingPercent = [5]float64{1, 2, 3, 4, 5}
	petGuardFractions       = map[int]bool{59: true, 60: true, 62: true, 63: true, 71: true}
)

func (s *Service) petGuardBonuses(ctx context.Context, p *domainpet.Pet) domainpet.SkillStatBonuses {
	bonuses := domainpet.NewSkillStatBonuses()
	if s.charRepo == nil || s.gameDataManager == nil {
		return bonuses
	}
	_, state, err := s.loadPetGuardCharacterState(ctx, p.CharacterID)
	if err != nil {
		return bonuses
	}
	place := -1
	for sid := 0; sid <= petGuardWarBeasts; sid++ {
		if p.ID > 0 && state.PetData[strconv.Itoa(sid)] == p.ID {
			place = sid
		}
	}
	if place < 0 {
		return bonuses
	}
	colors := s.guardColors(ctx, p.CharacterID)
	for sid := 1; sid <= petGuardWarBeasts; sid++ {
		if place != 0 && place != sid {
			continue
		}
		factor := guardFactor(state, colors, sid)
		if place == 0 {
			factor *= holyFactor(state, colors, sid)
		}
		s.addWarBeast(&bonuses, sid, state.LvData[strconv.Itoa(sid)], factor)
	}
	return bonuses
}

func guardFactor(state petGuardState, colors map[int64]int, sid int) float64 {
	percent := 0.0
	for i := 1; i <= petGuardGuardsPerSide; i++ {
		if color, ok := colors[state.PetData[strconv.Itoa(sid*10+i)]]; ok {
			percent += petGuardGuardPercent[color]
		}
	}
	return 1 + percent/100
}

func holyFactor(state petGuardState, colors map[int64]int, sid int) float64 {
	factor := 1 + petGuardHolyLevels[min(state.LvData["0"], petGuardHolyMax)].percent/100
	if color, ok := colors[state.PetData[strconv.Itoa(sid)]]; ok {
		factor *= 1 + petGuardStandingPercent[color]/100
	}
	return factor
}

func (s *Service) addWarBeast(bonuses *domainpet.SkillStatBonuses, sid, level int, factor float64) {
	row := s.gameDataManager.FindPetGuardByLevSid(min(level, petGuardWarBeastMax), sid)
	if row == nil {
		return
	}
	for _, line := range [][2]float64{{float64(row.Prop1), float64(row.PropVal1)}, {float64(row.Prop2), float64(row.PropVal2)}, {float64(row.Prop3), float64(row.PropVal3)}, {float64(row.Prop4), float64(row.PropVal4)}} {
		value := line[1] / petGuardScale * factor
		if petGuardFractions[int(line[0])] {
			value *= 100
		}
		bonuses.AddFeatureProp(int(line[0]), value)
	}
}

func (s *Service) guardColors(ctx context.Context, charID int64) map[int64]int {
	colors := map[int64]int{}
	pets, err := s.petRepo.FindByCharacterID(ctx, charID)
	if err != nil {
		return colors
	}
	for _, p := range pets {
		if s.isGuardPet(p) {
			colors[p.ID] = domainpet.ColorByGrowRate(p.GrowRate)
		}
	}
	return colors
}

func (s *Service) isGuardPet(p *domainpet.Pet) bool {
	if p == nil {
		return false
	}
	if tpl := s.gameDataManager.GetCreature(int(p.TemplateID)); tpl != nil {
		return int(tpl.ClassIds) == petGuardHolyClass && int(tpl.UseLv) >= petGuardUseLevel
	}
	return isPetEligibleForGuard(p)
}

func (s *Service) sameGuards(ctx context.Context, charID int64, state petGuardState, sid int, templateID int) int {
	if sid <= petGuardWarBeasts {
		return 0
	}
	pets, err := s.petRepo.FindByCharacterID(ctx, charID)
	if err != nil {
		return 0
	}
	templates := map[int64]int{}
	for _, p := range pets {
		templates[p.ID] = p.TemplateID
	}
	same := 0
	for i := 1; i <= petGuardGuardsPerSide; i++ {
		place := sid/10*10 + i
		petID := state.PetData[strconv.Itoa(place)]
		if place != sid && petID > 0 && templates[petID] == templateID {
			same++
		}
	}
	return same
}
