// What others see of a rider. Players who come into a map get the picture code of the form in use, because the news of
// getting on only reaches those who are there at that moment. A form that ran out is not shown.
package mount

import (
	"context"

	"go.uber.org/zap"
)

func (s *Service) RideLook(ctx context.Context, charID int64) (int64, bool) {
	state, err := s.loadState(ctx, charID)
	if err != nil {
		s.logger.Warn("mount of a player not read", zap.Int64("character_id", charID), zap.Error(err))
		return 0, false
	}
	expiry, owned := s.ownedDresses(state)[state.UseDress]
	if !owned || (expiry != permanentExpiry && expiry <= s.nowFunc().UnixMilli()) {
		return 0, false
	}
	code := s.DressResCode(state.UseDress)
	return code, code > 0
}
