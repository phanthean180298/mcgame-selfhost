// The passive "Nộ Mục" of a magic weapon (kind 2, but a recovery and not a stat row): more SP at the start of each
// round of a fight. The size stands in the text of its buff. Only the strongest form counts.
package combat

import (
	"context"

	"mcgame-server/internal/domain/combat"

	"go.uber.org/zap"
)

const (
	learnedPassiveKind = 2
	weaponSkillEnv     = 5
)

func (s *Service) spiritPassives(ctx context.Context, charID int64) []combat.RoundBuff {
	gm := s.getGameDataManager()
	if s.skillRepo == nil || gm == nil {
		return nil
	}
	learned, err := s.skillRepo.FindByCharacterID(ctx, charID)
	if err != nil {
		s.logger.Warn("Magic weapon passives not read", zap.Int64("character_id", charID), zap.Error(err))
		return nil
	}
	best := 0.0
	for _, entry := range learned {
		skill := gm.GetSkill(entry.SkillID)
		if skill == nil || int(skill.Kind) != learnedPassiveKind || int(skill.UseEnv) != weaponSkillEnv || int(skill.Type) != gamedataTypeMagicHeal {
			continue
		}
		buff := gm.GetBuff(int(skill.BuffID))
		if buff == nil {
			continue
		}
		if m := regenSpirit.FindStringSubmatch(tidyText(buff.Description)); m != nil {
			best = max(best, number(m[1]))
		}
	}
	if best == 0 {
		return nil
	}
	return []combat.RoundBuff{{Cycle: 1, Rounds: 1, Effect: combat.EffectRegenSP, Percent: best, Chance: alwaysWorks}}
}
