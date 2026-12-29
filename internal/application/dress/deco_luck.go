// The buff "Đội Quân Sắt Thép" (3264) adds ten points to the chance of raising a vessel, as its own words say and as
// the original client shows beside the chance (DecoratePanel.as, succRate).
package dress

import (
	"context"

	domainbuff "mcgame-server/internal/domain/buff"

	"go.uber.org/zap"
)

const (
	vesselLuckBuff  = 3264
	vesselLuckBonus = 10
)

type activeBuffs interface {
	ListActive(ctx context.Context, charID int64) ([]*domainbuff.Buff, error)
}

func (s *DecoHoleService) SetBuffs(buffs activeBuffs) {
	s.buffs = buffs
}

func (s *DecoHoleService) luckOf(ctx context.Context, charID int64) int {
	if s.buffs == nil {
		return 0
	}
	active, err := s.buffs.ListActive(ctx, charID)
	if err != nil {
		s.logger.Warn("vessel luck not read", zap.Int64("character_id", charID), zap.Error(err))
		return 0
	}
	for _, buff := range active {
		if buff.BuffID == vesselLuckBuff {
			return vesselLuckBonus
		}
	}
	return 0
}
