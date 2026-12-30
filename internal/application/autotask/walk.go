// A dungeon walked by hand. It lives in the record of the sweeps because both share the thing that opens the
// dungeon and the three runs a day. An open walk may be entered again without paying until it is finished or old.
// Each boss pays once in a walk, with the share of one fight from the table of the sweep, and a walk never pays for more fights
// than the sweep has. Got lists the things already picked up or touched.
package autotask

import (
	"context"
	"errors"
	"maps"
	"slices"
	"time"

	"mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

var ErrNoWalk = errors.New("phụ bản này chưa được mở, hãy gặp người gác cổng")

type walk struct {
	Start int64 `json:"st"`
	Won   []int `json:"won,omitempty"`
	Got   []int `json:"got,omitempty"`
}

func (w walk) isOpen(now time.Time, lasts time.Duration) bool {
	return w.Start > 0 && now.UnixMilli() < w.Start+lasts.Milliseconds()
}

func (s *Service) CheckWalk(ctx context.Context, charID int64, group int) error {
	open, err := s.open(ctx, charID)
	if err != nil {
		return err
	}
	return s.mayWalk(ctx, open, group)
}

func (s *Service) mayWalk(ctx context.Context, open *session, group int) error {
	if open.state.Runs[group] >= sweepsPerDay {
		return ErrDaily
	}
	return s.carries(ctx, open.char.ID, dungeons[group].entry, ErrNoEntry)
}

func (s *Service) OpenWalk(ctx context.Context, charID int64, group int) ([]*item.Item, error) {
	open, err := s.open(ctx, charID)
	if err != nil {
		return nil, err
	}
	if err := s.mayWalk(ctx, open, group); err != nil {
		return nil, err
	}
	before := open.state
	before.Runs, before.Walks = maps.Clone(open.state.Runs), maps.Clone(open.state.Walks)
	open.state.Runs[group]++
	open.state.Walks[group] = walk{Start: open.now.UnixMilli()}
	if err := s.save(ctx, open); err != nil {
		return nil, err
	}
	used, err := s.take(ctx, charID, []int{dungeons[group].entry})
	if err == nil {
		return used, nil
	}
	s.logger.Error("Dungeon walk not paid", zap.Int64("character_id", charID), zap.Int("dungeon", group), zap.Error(err))
	open.state = before
	if undo := s.save(ctx, open); undo != nil {
		s.logger.Error("Failed to undo a dungeon walk", zap.Int64("character_id", charID), zap.Int("dungeon", group), zap.Error(undo))
	}
	return nil, ErrRetry
}

func (s *Service) Walks(ctx context.Context, charID int64, lasts time.Duration) (map[int]time.Time, error) {
	open, err := s.open(ctx, charID)
	if err != nil {
		return nil, err
	}
	starts := make(map[int]time.Time, len(open.state.Walks))
	for group, each := range open.state.Walks {
		if each.isOpen(open.now, lasts) {
			starts[group] = time.UnixMilli(each.Start)
		}
	}
	return starts, nil
}

func (s *Service) WinWalkFight(ctx context.Context, charID int64, group, boss int, lasts time.Duration) (expShare float64, err error) {
	open, err := s.open(ctx, charID)
	if err != nil {
		return 0, err
	}
	current := open.state.Walks[group]
	if !current.isOpen(open.now, lasts) {
		return 0, ErrNoWalk
	}
	if slices.Contains(current.Won, boss) {
		return 0, nil
	}
	open.state.Walks[group] = walk{Start: current.Start, Won: append(slices.Clone(current.Won), boss), Got: current.Got}
	if err := s.save(ctx, open); err != nil {
		return 0, err
	}
	if len(current.Won) >= dungeons[group].battles {
		return 0, nil
	}
	return dungeons[group].expShare, nil
}

func (s *Service) TakeWalkThing(ctx context.Context, charID int64, group, thing int, lasts time.Duration) (isFirst bool, err error) {
	open, err := s.open(ctx, charID)
	if err != nil {
		return false, err
	}
	current := open.state.Walks[group]
	if !current.isOpen(open.now, lasts) {
		return false, ErrNoWalk
	}
	if slices.Contains(current.Got, thing) {
		return false, nil
	}
	open.state.Walks[group] = walk{Start: current.Start, Won: current.Won, Got: append(slices.Clone(current.Got), thing)}
	return true, s.save(ctx, open)
}
