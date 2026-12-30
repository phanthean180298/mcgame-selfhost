// The buff that doubles the divine practice points ("Nhân Đôi Thần Tu") counts for a round done by hand and for the
// automatic run, when it is running at the moment the points are paid.
package quest

import "context"

type SpiritRates interface {
	SpiritRate(ctx context.Context, characterID int64) int64
}

func (s *Service) SetSpiritRates(rates SpiritRates) {
	s.spiritRates = rates
}

func (s *Service) buffedSpirit(ctx context.Context, charID, spirit int64) int64 {
	if s.spiritRates == nil || spirit <= 0 {
		return spirit
	}
	return spirit * s.spiritRates.SpiritRate(ctx, charID)
}
