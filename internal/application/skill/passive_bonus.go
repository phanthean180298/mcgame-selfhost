// Learned passive skills (kind 2, type 11) raise the character for good: class, guild and magic weapon skills.
// Only the highest level of a skill counts. Target 1 of the client means the character and the own pet,
// so those skills help the pet too. Properties the character does not have (catching, pet exp) are skipped.
package skill

import (
	"context"

	statfeatureapp "mcgame-server/internal/application/statfeature"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const (
	passiveKind    = 2
	passiveType    = 11
	targetSelfBoth = 1
	percentRow     = 1
)

func (s *Service) learnedPassives(ctx context.Context, charID int64) []*models.SkillTemplate {
	if s == nil || s.gameData == nil || s.skillRepo == nil {
		return nil
	}
	learned, err := s.skillRepo.FindByCharacterID(ctx, charID)
	if err != nil {
		s.logger.Warn("Passive skills not read", zap.Int64("character_id", charID), zap.Error(err))
		return nil
	}
	highest := map[string]*models.SkillTemplate{}
	for _, entry := range learned {
		template := s.gameData.GetSkill(entry.SkillID)
		if template == nil || int(template.Kind) != passiveKind || int(template.Type) != passiveType {
			continue
		}
		if known := highest[template.CodeName]; known == nil || template.Level > known.Level {
			highest[template.CodeName] = template
		}
	}
	passives := make([]*models.SkillTemplate, 0, len(highest))
	for _, template := range highest {
		passives = append(passives, template)
	}
	return passives
}

func passiveTextLines(template *models.SkillTemplate, visit func(line textLine, value float64)) {
	level := int(template.Level)
	for _, line := range textPassives[template.CodeName] {
		if level >= 1 && level <= len(line.levels) && line.levels[level-1] != 0 {
			visit(line, line.levels[level-1])
		}
	}
}

func (s *Service) AggregateCharacterStatBonuses(ctx context.Context, charID int64) domainchar.EquipmentStatBonuses {
	bonuses := domainchar.NewEquipmentStatBonuses()
	for _, template := range s.learnedPassives(ctx, charID) {
		statfeatureapp.ApplyBuffTemplateBonus(&bonuses, s.gameData.GetBuff(int(template.BuffID)))
		passiveTextLines(template, func(line textLine, value float64) {
			if line.reach == reachPet {
				return
			}
			row := &models.BuffTemplate{Prop1: float64(line.prop), PropNum1: value, PercentFlag: percentRow}
			if line.flat {
				row.PercentFlag = 0
			}
			statfeatureapp.ApplyBuffTemplateBonus(&bonuses, row)
		})
	}
	return bonuses
}

func (s *Service) PetPassivePercents(ctx context.Context, charID int64) map[int]float64 {
	percents := map[int]float64{}
	for _, template := range s.learnedPassives(ctx, charID) {
		if int(template.TargetType) != targetSelfBoth {
			continue
		}
		passiveTextLines(template, func(line textLine, value float64) {
			if line.reach != reachOwner {
				percents[line.prop] += value
			}
		})
	}
	return percents
}
