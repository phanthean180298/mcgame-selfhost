// Tells a fight who the married partner of a player is, for the couple skills.
package combat

import (
	"context"

	"mcgame-server/internal/domain/marriage"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type Marriages interface {
	FindByPartner(ctx context.Context, characterID int64) (*marriage.MarriageRecord, error)
}

func (s *Service) SetMarriages(marriages Marriages) {
	s.marriages = marriages
}

func (s *Service) partnerOf(ctx context.Context, charID int64) int64 {
	if s.marriages == nil {
		return 0
	}
	record, err := s.marriages.FindByPartner(ctx, charID)
	if err != nil {
		if !pkgerrors.Is(err, pkgerrors.ErrNotFound) {
			s.logger.Warn("Marriage not read for the battle", zap.Int64("character_id", charID), zap.Error(err))
		}
		return 0
	}
	if record == nil {
		return 0
	}
	if record.Partner1ID == charID {
		return record.Partner2ID
	}
	return record.Partner1ID
}
