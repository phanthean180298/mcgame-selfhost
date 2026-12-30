// "Tự động hoàn thành phụ bản": sweep a dungeon by waiting, or by gold.
// Every step saves the queue first and charges or pays only when that save succeeded, so nothing pays twice.
package autotask

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"slices"
	"time"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/domain/activity"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

const activityKey = "auto_task"

var (
	ErrClosed  = errors.New("phụ bản này chưa thể tự động hoàn thành")
	ErrBusy    = errors.New("phụ bản này đang tự động hoàn thành hoặc chưa nhận thưởng")
	ErrDaily   = errors.New("hôm nay phụ bản này đã đi đủ 3 lần")
	ErrNoEntry = errors.New("thiếu vật phẩm vào phụ bản, hãy nhận ở Sứ Giả Mở Phụ Bản tại Tiên Lạp Thành")
	ErrNoTurns = errors.New("đã hết lượt miễn phí và không có Sách Tự Động Hoàn Thành Phụ Bản")
	ErrMoney   = errors.New("không đủ bạc hoặc vàng")
	ErrNothing = errors.New("không có phần thưởng để nhận")
	ErrRetry   = errors.New("thao tác quá nhanh, hãy thử lại")
)

type Characters interface {
	FindByID(ctx context.Context, id int64) (*character.Character, error)
	Update(ctx context.Context, char *character.Character) error
}

type Things interface {
	CountCarriedItemsByTemplateID(ctx context.Context, charID int64, templateID int) (int, error)
	ConsumeCarriedItemsByTemplateID(ctx context.Context, charID int64, templateID int, count int) ([]appitem.InventoryChange, error)
}

type Service struct {
	states activity.States
	chars  Characters
	things Things
	logger *zap.Logger
	now    func() time.Time
}

type Result struct {
	Char     *character.Character
	Used     []*item.Item
	Exp      int64
	OldLevel int
	LevelUp  bool
	Panel    map[string]interface{}
}

func NewService(states activity.States, chars Characters, things Things, logger *zap.Logger) *Service {
	return &Service{states: states, chars: chars, things: things, logger: logger, now: time.Now}
}

type session struct {
	char    *character.Character
	version int
	state   queueState
	now     time.Time
}

func (s *Service) open(ctx context.Context, charID int64) (*session, error) {
	char, err := s.chars.FindByID(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("load character: %w", err)
	}
	version, raw, err := s.states.Get(ctx, charID, activityKey)
	if err != nil {
		return nil, err
	}
	var saved queueState
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &saved); err != nil {
			return nil, fmt.Errorf("read auto task state: %w", err)
		}
	}
	now := s.now()
	return &session{char: char, version: version, state: saved.at(now), now: now}, nil
}

func (s *Service) save(ctx context.Context, open *session) error {
	raw, err := json.Marshal(open.state)
	if err != nil {
		return fmt.Errorf("write auto task state: %w", err)
	}
	saved, err := s.states.Save(ctx, open.char.ID, activityKey, open.version, raw)
	if err != nil {
		return err
	}
	if !saved {
		return ErrRetry
	}
	open.version++
	return nil
}

func (s *Service) result(open *session) *Result {
	return &Result{Char: open.char, OldLevel: open.char.Level, Panel: open.state.payload(open.char.Level, open.now)}
}

func (s *Service) View(ctx context.Context, charID int64) (*Result, error) {
	open, err := s.open(ctx, charID)
	if err != nil {
		return nil, err
	}
	return s.result(open), nil
}

func (s *Service) Start(ctx context.Context, charID int64, id int) (*Result, error) {
	d, ok := dungeons[id]
	if !ok {
		return nil, ErrClosed
	}
	open, err := s.open(ctx, charID)
	if err != nil {
		return nil, err
	}
	if open.state.holds(id) {
		return nil, ErrBusy
	}
	if open.state.Runs[d.group] >= sweepsPerDay {
		return nil, ErrDaily
	}
	if open.char.Money < d.silver {
		return nil, ErrMoney
	}
	if err := s.carries(ctx, charID, d.entry, ErrNoEntry); err != nil {
		return nil, err
	}
	before := open.state
	before.Runs = maps.Clone(open.state.Runs)
	taken := []int{d.entry}
	if open.state.Used >= freeSweeps(open.char.Level) {
		if err := s.carries(ctx, charID, sweepBookItem, ErrNoTurns); err != nil {
			return nil, err
		}
		taken = append(taken, sweepBookItem)
	} else {
		open.state.Used++
	}
	open.state.Runs[d.group]++
	open.state.Queue = append(slices.Clone(open.state.Queue), id)
	if open.state.Run == nil {
		open.state.startNext(open.now.UnixMilli())
	}
	if err := s.save(ctx, open); err != nil {
		return nil, err
	}
	used, err := s.take(ctx, charID, taken)
	if err != nil {
		s.logger.Error("Auto task start not paid", zap.Int64("character_id", charID), zap.Int("dungeon", id), zap.Error(err))
		open.state = before
		if undo := s.save(ctx, open); undo != nil {
			s.logger.Error("Failed to undo an auto task start", zap.Int64("character_id", charID), zap.Int("dungeon", id), zap.Error(undo))
		}
		return nil, ErrRetry
	}
	open.char.Money -= d.silver
	if err := s.chars.Update(ctx, open.char); err != nil {
		return nil, fmt.Errorf("charge auto task: %w", err)
	}
	result := s.result(open)
	result.Used = used
	return result, nil
}

func (s *Service) carries(ctx context.Context, charID int64, templateID int, missing error) error {
	count, err := s.things.CountCarriedItemsByTemplateID(ctx, charID, templateID)
	if err != nil {
		return fmt.Errorf("count item %d: %w", templateID, err)
	}
	if count < 1 {
		return missing
	}
	return nil
}

func (s *Service) take(ctx context.Context, charID int64, templateIDs []int) ([]*item.Item, error) {
	used := make([]*item.Item, 0, len(templateIDs))
	for _, templateID := range templateIDs {
		changes, err := s.things.ConsumeCarriedItemsByTemplateID(ctx, charID, templateID, 1)
		if err != nil {
			return nil, fmt.Errorf("take item %d: %w", templateID, err)
		}
		for _, change := range changes {
			if change.Deleted {
				change.Item.StackCount = 0
			}
			used = append(used, change.Item)
		}
	}
	return used, nil
}

func (s *Service) Cancel(ctx context.Context, charID int64, id int) (*Result, error) {
	open, err := s.open(ctx, charID)
	if err != nil {
		return nil, err
	}
	elapsed, found := open.state.remove(id, open.now)
	if !found {
		return s.result(open), nil
	}
	if battles := int(elapsed / battleTime); battles > 0 {
		open.state.Finish[id] = min(battles, dungeons[id].battles)
	}
	if err := s.save(ctx, open); err != nil {
		return nil, err
	}
	return s.result(open), nil
}

func (s *Service) FinishPrice(ctx context.Context, charID int64, id int) (int64, error) {
	open, err := s.open(ctx, charID)
	if err != nil {
		return 0, err
	}
	elapsed, found := open.state.remove(id, open.now)
	if !found {
		return 0, nil
	}
	return dungeons[id].finishPrice(elapsed), nil
}

func (s *Service) FinishByGold(ctx context.Context, charID int64, id int) (*Result, error) {
	open, err := s.open(ctx, charID)
	if err != nil {
		return nil, err
	}
	elapsed, found := open.state.remove(id, open.now)
	if !found {
		return s.result(open), nil
	}
	price := dungeons[id].finishPrice(elapsed)
	if open.char.Gold < price {
		return nil, ErrMoney
	}
	open.state.Finish[id] = dungeons[id].battles
	if err := s.save(ctx, open); err != nil {
		return nil, err
	}
	open.char.Gold -= price
	if err := s.chars.Update(ctx, open.char); err != nil {
		return nil, fmt.Errorf("charge auto task finish: %w", err)
	}
	return s.result(open), nil
}

func (s *Service) Claim(ctx context.Context, charID int64, id int) (*Result, error) {
	open, err := s.open(ctx, charID)
	if err != nil {
		return nil, err
	}
	battles := open.state.Finish[id]
	if battles <= 0 {
		return nil, ErrNothing
	}
	delete(open.state.Finish, id)
	if err := s.save(ctx, open); err != nil {
		return nil, err
	}
	exp, silver := dungeons[id].reward(open.char.Level, battles)
	result := s.result(open)
	result.Exp = exp
	open.char.MoneyBind += silver
	result.LevelUp = open.char.GainExperience(exp)
	if err := s.chars.Update(ctx, open.char); err != nil {
		return nil, fmt.Errorf("pay auto task: %w", err)
	}
	s.logger.Info("Auto task paid", zap.Int64("character_id", charID), zap.Int("dungeon", id), zap.Int("battles", battles), zap.Int64("exp", exp))
	return result, nil
}
