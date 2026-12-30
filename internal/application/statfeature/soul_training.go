// Soul training (Luyện Hồn): the row of the reached level is the whole bonus, the levels below it are not added.
// The text of the original gives the same numbers to the character and to the pet that is out to fight, but not in
// fights between pets, which is why pet.FreshPet leaves them out. Approved by Phan on 30 December 2026.
package statfeature

import (
	"context"

	domainchar "mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
)

func (s *Service) eachSoulProp(level int, add func(prop int, value float64)) {
	if level <= 0 || s.gameDataManager == nil {
		return
	}
	row := s.gameDataManager.GetSoul(level)
	if row == nil {
		return
	}
	for _, pair := range [][2]float64{
		{row.Prop1, row.PropNum1}, {row.Prop2, row.PropNum2}, {row.Prop3, row.PropNum3}, {row.Prop4, row.PropNum4},
		{row.Prop5, row.PropNum5}, {row.Prop6, row.PropNum6}, {row.Prop7, row.PropNum7}, {row.Prop8, row.PropNum8},
		{row.Prop9, row.PropNum9}, {row.Prop10, row.PropNum10},
	} {
		add(int(pair[0]), pair[1])
	}
}

func (s *Service) applySoulBonus(bonuses *domainchar.EquipmentStatBonuses, soulLevel int) {
	if bonuses == nil {
		return
	}
	s.eachSoulProp(soulLevel, func(prop int, value float64) { applyCharacterPropBonus(bonuses, prop, value) })
}

func (s *Service) SoulTrainingBonuses(ctx context.Context, charID int64) domainpet.SkillStatBonuses {
	bonuses := domainpet.NewSkillStatBonuses()
	if s == nil || s.repo == nil {
		return bonuses
	}
	progression, err := s.repo.GetCharacterProgression(ctx, charID)
	if err != nil || progression == nil {
		return bonuses
	}
	s.eachSoulProp(progression.SoulLevel, bonuses.AddFeatureProp)
	return bonuses
}
