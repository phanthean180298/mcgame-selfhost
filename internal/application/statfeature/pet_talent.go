// Open-sourced by BaoLT

// Pet talent bonuses for the battle pet. Values are stored a hundred times larger
// than shown. The energy of the inlaid stones raises every talent value by 2, 4, 6,
// 8 or 10 percent at 100, 200, 400, 700 and 850 energy, as the client's panel says.
package statfeature

import (
	"context"

	domainpet "mcgame-server/internal/domain/pet"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata/models"
)

const talentValueScale = 100

var talentEnergySteps = [][2]float64{{850, 10}, {700, 8}, {400, 6}, {200, 4}, {100, 2}}

func talentEnergyRate(energy float64) float64 {
	for _, step := range talentEnergySteps {
		if energy >= step[0] {
			return step[1]
		}
	}
	return 0
}

func (s *Service) talentRecords(state map[string]interface{}, key string) []*models.PetTalentTemplate {
	records := make([]*models.PetTalentTemplate, 0)
	for _, raw := range stateValueAsMap(state, key) {
		id, ok := intValue(raw)
		if !ok {
			continue
		}
		if record := s.gameDataManager.GetPetTalent(id); record != nil {
			records = append(records, record)
		}
	}
	return records
}

func (s *Service) TalentBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses {
	bonuses := domainpet.NewSkillStatBonuses()
	if s == nil || s.gameDataManager == nil {
		return bonuses
	}
	state, err := s.growthState(ctx, charID, domainfeature.FeaturePetTalent)
	if err != nil {
		return bonuses
	}
	stones := s.talentRecords(state, "inTal")
	energy := 0.0
	for _, stone := range stones {
		energy += stone.P
	}
	factor := (1 + talentEnergyRate(energy)/100) / talentValueScale
	for _, record := range append(s.talentRecords(state, "tal"), stones...) {
		bonuses.AddFeatureProp(int(record.PropType), record.PropVal*factor)
	}
	return bonuses
}
