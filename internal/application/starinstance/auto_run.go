// "Tự động" of a star palace (GamePredef.TASK 101 to 112): the palace is fought again without the player, three
// minutes a fight, one daily attempt each, and pays all that the same win pays by hand. The rules are the client's
// own text: the palace must have been won at that difficulty, and the player must be alone. Finishing at once costs
// one gold for every two minutes left. A run goes on while the player is away. Stopping it pays the finished fights
// and gives the other attempts of the same day back.
package starinstance

import (
	"context"
	"errors"
	"fmt"
	"time"

	domainchar "mcgame-server/internal/domain/character"

	"go.uber.org/zap"
)

var (
	ErrAutoRunBusy    = errors.New("thao tác quá nhanh, hãy thử lại")
	ErrAutoRunClosed  = errors.New("hãy mở lại bảng tự động từ bản đồ Tinh Cung")
	ErrAutoRunFirst   = errors.New("hãy tự thắng cung này ở độ khó này trước")
	ErrAutoRunGroup   = errors.New("hãy rời nhóm trước khi tự động khiêu chiến")
	ErrAutoRunRunning = errors.New("bạn đang tự động hoàn thành nhiệm vụ khác")
	ErrAutoRunTimes   = errors.New("số lần khiêu chiến hôm nay không đủ")
	ErrAutoRunBag     = errors.New("túi đồ cần ít nhất 1 ô trống")
	ErrAutoRunGold    = errors.New("không đủ vàng")
)

type AutoRunView struct {
	Task, Sid, Level    int
	Fights              int
	DailyMax, DailyUsed int
	Running             bool
	Elapsed, FightTime  time.Duration
	Exp                 int64
}

type AutoRunResult struct {
	Task, Fights        int
	Left                time.Duration
	Char                *domainchar.Character
	Exp, Money          int64
	OldLevel            int
	LevelUp             bool
	Prizes              []GivenPrize
	PlanIDs             []int64
	DailyMax, DailyUsed int
}

func (s *Service) OpenAutoRun(ctx context.Context, charID int64, sid, level int) (*AutoRunView, error) {
	if sid < WarMapSidMin || sid > WarMapSidMax {
		return nil, ErrInvalidSid
	}
	if level < WarMapLevelMin || level > WarMapLevelMax {
		return nil, ErrInvalidLevel
	}
	version, run, err := s.loadAutoRun(ctx, charID)
	if err != nil {
		return nil, err
	}
	if !run.running() {
		run = autoRunState{Sid: sid, Level: level}
	}
	state, err := s.dailyState(ctx, charID)
	if err != nil {
		return nil, err
	}
	view := &AutoRunView{Task: TaskOfPalace(run.Sid), Sid: run.Sid, Level: run.Level, Fights: 1, FightTime: autoFightTime,
		DailyMax: state.DailyMax, DailyUsed: state.DailyUsed}
	if view.Exp, _, err = s.winPay(ctx, charID, run); err != nil {
		return nil, err
	}
	if run.running() {
		view.Running, view.Fights, view.Elapsed = true, run.Fights, run.elapsed(s.nowFunc())
		return view, nil
	}
	if state.Scores[level][sid] <= 0 {
		return nil, ErrAutoRunFirst
	}
	return view, s.saveAutoRun(ctx, charID, version, run)
}

func (s *Service) AutoRunning(ctx context.Context, charID int64) (bool, error) {
	_, run, err := s.loadAutoRun(ctx, charID)
	return run.running(), err
}

func (s *Service) AutoRunGold(ctx context.Context, charID int64) (int64, error) {
	_, run, err := s.loadAutoRun(ctx, charID)
	if err != nil || !run.running() {
		return 0, err
	}
	return goldFor(run.length() - run.elapsed(s.nowFunc())), nil
}

func (s *Service) StartAutoRun(ctx context.Context, charID int64, sid, fights int) (*WarMapState, error) {
	return s.beginAutoRun(ctx, charID, sid, fights, s.nowFunc())
}

func (s *Service) StopAutoRun(ctx context.Context, charID int64, whenOver bool) (*AutoRunResult, error) {
	return s.endAutoRun(ctx, charID, whenOver, false)
}

func (s *Service) FinishAutoRunByGold(ctx context.Context, charID int64, sid, fights int) (*AutoRunResult, error) {
	running, err := s.AutoRunning(ctx, charID)
	if err != nil {
		return nil, err
	}
	if running {
		return s.endAutoRun(ctx, charID, false, true)
	}
	char, err := s.character(ctx, charID)
	if err != nil {
		return nil, err
	}
	if fights < 1 || fights > WarMapMaxSmax {
		return nil, ErrAutoRunTimes
	}
	if char.Gold < goldFor(time.Duration(fights)*autoFightTime) {
		return nil, ErrAutoRunGold
	}
	if _, err := s.beginAutoRun(ctx, charID, sid, fights, s.nowFunc()); err != nil {
		return nil, err
	}
	return s.endAutoRun(ctx, charID, false, true)
}

func (s *Service) mayAutoRun(ctx context.Context, charID int64, run autoRunState, state *WarMapState) error {
	if state.Scores[run.Level][run.Sid] <= 0 {
		return ErrAutoRunFirst
	}
	if state.DailyUsed+run.Fights > state.DailyMax {
		return ErrAutoRunTimes
	}
	hasStar, err := s.hasStar(ctx, charID, run.Sid, run.Level)
	if err != nil {
		return err
	}
	if !hasStar {
		return ErrCultivationRequired
	}
	for _, rule := range []struct {
		check   func(context.Context, int64) (bool, error)
		refusal error
	}{{s.autoRuns.inGroup, ErrAutoRunGroup}, {s.autoRuns.busy, ErrAutoRunRunning}} {
		if rule.check == nil {
			continue
		}
		refused, err := rule.check(ctx, charID)
		if err != nil {
			return fmt.Errorf("star_instance: check auto run: %w", err)
		}
		if refused {
			return rule.refusal
		}
	}
	if s.prizes.items == nil {
		return nil
	}
	free, err := s.prizes.items.GetBagRemainingSlots(ctx, charID)
	if err != nil {
		return fmt.Errorf("star_instance: check bag: %w", err)
	}
	if free < autoRunBagRoom {
		return ErrAutoRunBag
	}
	return nil
}

func (s *Service) beginAutoRun(ctx context.Context, charID int64, sid, fights int, start time.Time) (*WarMapState, error) {
	version, chosen, err := s.loadAutoRun(ctx, charID)
	if err != nil {
		return nil, err
	}
	if chosen.running() {
		return nil, ErrAutoRunRunning
	}
	if chosen.Sid != sid || chosen.Level < WarMapLevelMin {
		return nil, ErrAutoRunClosed
	}
	if fights < 1 || fights > WarMapMaxSmax {
		return nil, ErrAutoRunTimes
	}
	state, err := s.dailyState(ctx, charID)
	if err != nil {
		return nil, err
	}
	run := autoRunState{Sid: sid, Level: chosen.Level, Fights: fights, Start: start.UnixMilli(), Cycle: state.ResetCycle}
	if err := s.mayAutoRun(ctx, charID, run, state); err != nil {
		return nil, err
	}
	if err := s.saveAutoRun(ctx, charID, version, run); err != nil {
		return nil, err
	}
	state.DailyUsed += fights
	if err := s.saveState(ctx, charID, state); err != nil {
		if undo := s.saveAutoRun(ctx, charID, version+1, chosen); undo != nil {
			s.logger.Error("star_instance: auto run start not undone", zap.Int64("char_id", charID), zap.Error(undo))
		}
		return nil, err
	}
	return state, nil
}

func (s *Service) endAutoRun(ctx context.Context, charID int64, whenOver, byGold bool) (*AutoRunResult, error) {
	version, run, err := s.loadAutoRun(ctx, charID)
	if err != nil {
		return nil, err
	}
	if !run.running() {
		return nil, ErrAutoRunClosed
	}
	elapsed := run.elapsed(s.nowFunc())
	left := run.length() - elapsed
	if whenOver && left > 0 {
		return &AutoRunResult{Task: TaskOfPalace(run.Sid), Left: left}, nil
	}
	char, err := s.character(ctx, charID)
	if err != nil {
		return nil, err
	}
	fights, price := run.fightsAfter(elapsed), int64(0)
	if byGold && left > 0 {
		fights, price = run.Fights, goldFor(left)
	}
	if char.Gold < price {
		return nil, ErrAutoRunGold
	}
	exp, money, err := s.winPay(ctx, charID, run)
	if err != nil {
		return nil, err
	}
	if err := s.saveAutoRun(ctx, charID, version, run.chosen()); err != nil {
		return nil, err
	}
	result := &AutoRunResult{Task: TaskOfPalace(run.Sid), Fights: fights, Char: char, OldLevel: char.Level,
		Exp: exp * int64(fights), Money: money * int64(fights)}
	if err := s.payAutoRun(ctx, run, price, result); err != nil {
		return nil, err
	}
	s.giveBackAttempts(ctx, charID, run, result)
	return result, nil
}

func (s *Service) payAutoRun(ctx context.Context, run autoRunState, price int64, result *AutoRunResult) error {
	char := result.Char
	if result.Fights == 0 {
		return nil
	}
	char.Gold -= price
	char.MoneyBind += result.Money
	if result.Exp > 0 {
		result.LevelUp = char.GainExperience(result.Exp)
	}
	if err := char.AddCurrency(domainchar.CurrencyStarPnt, StarPntForLevel(run.Level)*result.Fights); err != nil {
		s.logger.Error("star_instance: auto run star points not added", zap.Int64("char_id", char.ID), zap.Error(err))
	}
	if err := s.charRepo.Update(ctx, char); err != nil {
		s.logger.Error("star_instance: auto run not paid", zap.Int64("char_id", char.ID), zap.Int("sid", run.Sid),
			zap.Int("level", run.Level), zap.Int("fights", result.Fights), zap.Error(err))
		return fmt.Errorf("star_instance: pay auto run: %w", err)
	}
	result.Prizes, result.PlanIDs = s.GivePrizes(ctx, char.ID, run.Sid, run.Level, result.Fights)
	s.logger.Info("star_instance: auto run paid", zap.Int64("char_id", char.ID), zap.Int("sid", run.Sid), zap.Int("level", run.Level),
		zap.Int("fights", result.Fights), zap.Int64("exp", result.Exp), zap.Int64("gold", price), zap.Int64s("plans", result.PlanIDs))
	return nil
}

func (s *Service) giveBackAttempts(ctx context.Context, charID int64, run autoRunState, result *AutoRunResult) {
	state, err := s.dailyState(ctx, charID)
	unused := run.Fights - result.Fights
	if err == nil && unused > 0 && state.ResetCycle == run.Cycle {
		state.DailyUsed = max(0, state.DailyUsed-unused)
		err = s.saveState(ctx, charID, state)
	}
	if err != nil {
		s.logger.Error("star_instance: attempts not given back", zap.Int64("char_id", charID), zap.Int("attempts", unused), zap.Error(err))
		return
	}
	result.DailyMax, result.DailyUsed = state.DailyMax, state.DailyUsed
}

func (s *Service) winPay(ctx context.Context, charID int64, run autoRunState) (exp, money int64, err error) {
	if s.autoRuns.pay == nil {
		return 0, 0, nil
	}
	exp, money, err = s.autoRuns.pay(ctx, charID, run.Sid, run.Level)
	if err != nil {
		return 0, 0, fmt.Errorf("star_instance: pay of a win: %w", err)
	}
	return exp, money, nil
}
