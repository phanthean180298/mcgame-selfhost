// The free one hour buffs of the pay officer in Tiên Lạp Thành (NPC 186), asked by Phan on 30 December 2026: double
// divine practice points (buff 278) and double battle experience for the character and the pet (buffs 282 and 283).
// The hour is Phan's word. No source says how often they can be taken; each one is given once a day, so that it does
// not run for ever. The count is taken before the buff starts and goes back when the start fails. A buff that still runs starts again at one hour, it does not grow longer.
package buff

import (
	"context"
	"errors"
	"time"

	domainbuff "mcgame-server/internal/domain/buff"

	"go.uber.org/zap"
)

const (
	SpiritDouble    = 278
	ExpDouble       = 282
	PetExpDouble    = 283
	dailyDoubleTime = time.Hour
	doubleRate      = 2
	dailyDoubleFrom = "npc_186"
)

type DailyDouble struct {
	kind  string
	buffs []int
}

var (
	DailySpirit = DailyDouble{kind: "double_spirit", buffs: []int{SpiritDouble}}
	DailyExp    = DailyDouble{kind: "double_exp", buffs: []int{ExpDouble, PetExpDouble}}
)

var (
	ErrDoubleTaken    = errors.New("buff: already taken today")
	errDoubleNotReady = errors.New("buff: daily counts are not connected")
)

type DailyCounts interface {
	Add(ctx context.Context, characterID int64, day time.Time, kind string, step int) (int, error)
	Move(ctx context.Context, characterID int64, day time.Time, kind string, from, to int) (bool, error)
}

func (s *Service) SetDailyCounts(counts DailyCounts) {
	s.dailyCounts = counts
}

func (s *Service) TakeDailyDouble(ctx context.Context, characterID int64, double DailyDouble) ([]*domainbuff.Buff, error) {
	if s == nil || s.dailyCounts == nil {
		return nil, errDoubleNotReady
	}
	day := time.Now()
	if _, err := s.dailyCounts.Add(ctx, characterID, day, double.kind, 0); err != nil {
		return nil, err
	}
	taken, err := s.dailyCounts.Move(ctx, characterID, day, double.kind, 0, 1)
	if err != nil {
		return nil, err
	}
	if !taken {
		return nil, ErrDoubleTaken
	}
	started := make([]*domainbuff.Buff, 0, len(double.buffs))
	for _, buffID := range double.buffs {
		running, err := s.AddOrRefresh(ctx, characterID, AddRequest{
			BuffID: buffID, BuffType: domainbuff.TypeTimed, Source: dailyDoubleFrom, Duration: dailyDoubleTime,
		})
		if err != nil {
			s.giveBackDouble(ctx, characterID, day, double.kind)
			return nil, err
		}
		started = append(started, running)
	}
	return started, nil
}

func (s *Service) giveBackDouble(ctx context.Context, characterID int64, day time.Time, kind string) {
	if moved, err := s.dailyCounts.Move(ctx, characterID, day, kind, 1, 0); err != nil || !moved {
		s.logger.Error("buff: daily double not given back", zap.Int64("character_id", characterID), zap.String("kind", kind), zap.Error(err))
	}
}

func (s *Service) SpiritRate(ctx context.Context, characterID int64) int64 {
	active, err := s.ListActive(ctx, characterID)
	if err != nil {
		s.logger.Warn("buff: divine practice rate failed", zap.Int64("character_id", characterID), zap.Error(err))
		return 1
	}
	for _, b := range active {
		if b.BuffID == SpiritDouble {
			return doubleRate
		}
	}
	return 1
}
