// "Tự động hoàn thành phụ bản": sweep a finished dungeon by waiting, or by gold.
// Every step saves the queue first and charges or pays only when that save succeeded, so nothing pays twice.
package autotask

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"time"

	"mcgame-server/internal/domain/activity"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

const activityKey = "auto_task"

var (
	ErrClosed  = errors.New("phụ bản này chưa thể tự động hoàn thành")
	ErrNotDone = errors.New("hãy tự hoàn thành phụ bản này một lần trước")
	ErrBusy    = errors.New("phụ bản này đang tự động hoàn thành hoặc chưa nhận thưởng")
	ErrNoTurns = errors.New("đã hết lượt miễn phí và không có Sách Tự Động Hoàn Thành Phụ Bản")
	ErrMoney   = errors.New("không đủ bạc hoặc vàng")
	ErrNothing = errors.New("không có phần thưởng để nhận")
	ErrRetry   = errors.New("thao tác quá nhanh, hãy thử lại")
)

type Characters interface {
	FindByID(ctx context.Context, id int64) (*character.Character, error)
	Update(ctx context.Context, char *character.Character) error
}

type Books interface {
	ConsumeItemByTemplateID(ctx context.Context, charID int64, templateID int) (*item.Item, error)
}

type History interface {
	GetCompletedQuestIDs(ctx context.Context, characterID int64) ([]int, error)
}

type Service struct {
	states  activity.States
	chars   Characters
	books   Books
	history History
	logger  *zap.Logger
	now     func() time.Time
}

type Result struct {
	Char     *character.Character
	Book     *item.Item
	Exp      int64
	OldLevel int
	LevelUp  bool
	Panel    map[string]interface{}
}

func NewService(states activity.States, chars Characters, books Books, history History, logger *zap.Logger) *Service {
	return &Service{states: states, chars: chars, books: books, history: history, logger: logger, now: time.Now}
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
	done, err := s.history.GetCompletedQuestIDs(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("load finished quests: %w", err)
	}
	if !slices.Contains(done, d.lastQuest) {
		return nil, ErrNotDone
	}
	if open.char.Money < d.silver {
		return nil, ErrMoney
	}
	before := open.state
	needsBook := open.state.Used >= freeSweeps(open.char.Level)
	if !needsBook {
		open.state.Used++
	}
	open.state.Queue = append(slices.Clone(open.state.Queue), id)
	if open.state.Run == nil {
		open.state.startNext(open.now.UnixMilli())
	}
	if err := s.save(ctx, open); err != nil {
		return nil, err
	}
	var book *item.Item
	if needsBook {
		book, err = s.books.ConsumeItemByTemplateID(ctx, charID, sweepBookItem)
		if err != nil || book == nil {
			open.state = before
			if undo := s.save(ctx, open); undo != nil {
				s.logger.Error("Failed to undo an auto task start", zap.Int64("character_id", charID), zap.Int("dungeon", id), zap.Error(undo))
			}
			return nil, ErrNoTurns
		}
	}
	open.char.Money -= d.silver
	if err := s.chars.Update(ctx, open.char); err != nil {
		return nil, fmt.Errorf("charge auto task: %w", err)
	}
	result := s.result(open)
	result.Book = book
	return result, nil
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
