// Buffs that last a number of battles. Every finished battle takes one from each of them; the buff ends
// with the last one. The changed buffs are returned so the client can be told, an ended one with zero
// battles left.
package buff

import (
	"context"

	domainbuff "mcgame-server/internal/domain/buff"

	"go.uber.org/zap"
)

func (s *Service) SpendBattle(ctx context.Context, characterID int64) []*domainbuff.Buff {
	if s == nil {
		return nil
	}
	active, err := s.ListActive(ctx, characterID)
	if err != nil {
		s.logger.Warn("buff: battle count failed", zap.Int64("character_id", characterID), zap.Error(err))
		return nil
	}
	var changed []*domainbuff.Buff
	for _, b := range active {
		if b.BattlesLeft == nil {
			continue
		}
		after, err := s.spendOneBattle(ctx, b)
		if err != nil {
			s.logger.Warn("buff: battle not counted", zap.Int64("character_id", characterID),
				zap.Int("buff_id", b.BuffID), zap.Error(err))
			continue
		}
		changed = append(changed, after)
	}
	return changed
}

func (s *Service) spendOneBattle(ctx context.Context, b *domainbuff.Buff) (*domainbuff.Buff, error) {
	after := *b
	left := max(*b.BattlesLeft-1, 0)
	after.BattlesLeft = &left
	if left == 0 {
		return &after, s.repo.Delete(ctx, b.ID)
	}
	return s.repo.Upsert(ctx, &after)
}
