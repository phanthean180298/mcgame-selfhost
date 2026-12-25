// Books that change how monsters are met while they run: none at all, one at every check, one while standing
// still, and a full side of monsters. "No monsters" wins when it runs together with the others.
package buff

import (
	"context"

	"go.uber.org/zap"
)

const (
	NoEncounter      = 313
	SureEncounter    = 314
	EncounterInPlace = 1203
	FullEncounter    = 1365
)

type EncounterRules struct {
	None bool
	Sure bool
	Full bool
}

func (s *Service) EncounterRules(ctx context.Context, characterID int64) EncounterRules {
	var rules EncounterRules
	if s == nil {
		return rules
	}
	active, err := s.ListActive(ctx, characterID)
	if err != nil {
		s.logger.Warn("buff: encounter rules failed", zap.Int64("character_id", characterID), zap.Error(err))
		return rules
	}
	for _, b := range active {
		rules.None = rules.None || b.BuffID == NoEncounter
		rules.Sure = rules.Sure || b.BuffID == SureEncounter
		rules.Full = rules.Full || b.BuffID == FullEncounter
	}
	return rules
}
