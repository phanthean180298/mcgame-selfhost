// What titles add to the numbers of their owner. The table of titles names the state of every title in "b" (TBL_BUFF).
// A lasting title counts while it is worn, as setTitle answers with its state. A title with an end counts while it is owned:
// the original asks for its state in the bar of states (TitleCustomPanel), whether the title is shown or not.
package title

import (
	"context"

	statfeatureapp "mcgame-server/internal/application/statfeature"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func buffIDOf(title *models.TitleTemplate) int {
	if title == nil {
		return 0
	}
	if title.BuffID != nil && *title.BuffID > 0 {
		return int(*title.BuffID)
	}
	return int(title.B)
}

func (s *Service) AggregateCharacterStatBonuses(ctx context.Context, characterID int64) domainchar.EquipmentStatBonuses {
	bonuses := domainchar.NewEquipmentStatBonuses()
	if s == nil || s.gameData == nil {
		return bonuses
	}
	worn, err := s.repo.GetActiveTitle(ctx, characterID)
	if err != nil {
		s.logger.Warn("The worn title could not be read", zap.Int64("character_id", characterID), zap.Error(err))
	}
	timed, err := s.repo.GetCharacterSpecialTitles(ctx, characterID)
	if err != nil {
		s.logger.Warn("The titles with an end could not be read", zap.Int64("character_id", characterID), zap.Error(err))
	}
	for _, id := range append([]int{worn}, timed...) {
		if buff := s.gameData.GetBuff(buffIDOf(s.gameData.GetTitle(id))); buff != nil {
			statfeatureapp.ApplyBuffTemplateBonus(&bonuses, buff)
		}
	}
	return bonuses
}
