// "Tự động tu hành" and "Tự động thần tu": the practice loop (20 rounds) and the divine loop (10 rounds) run on
// their own, 90 seconds a round, with the costs of the client's own table (GamePredef.TASK 51 and 52: 200000 silver
// to start, 20 gold to finish at once, less for a run that is under way). The practice loop must be finished by hand
// once first; the divine one needs its VIP right. Each round pays what the same round pays by hand. A run goes on
// while the player is away. Stopping it pays the finished rounds only, and the loop counts as taken.
package quest

import (
	"context"
	"errors"
	"fmt"
	"time"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/guild"
	"mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/quest"
	"mcgame-server/internal/gamedata/predef"

	"go.uber.org/zap"
)

var (
	ErrAutoLoopClosed  = errors.New("nhiệm vụ này chưa thể tự động hoàn thành")
	ErrAutoLoopFirst   = errors.New("hãy tự hoàn thành một lượt 20 vòng nhiệm vụ này trước")
	ErrAutoLoopRight   = errors.New("cấp VIP của bạn chưa có quyền tự động thần tu")
	ErrAutoLoopGroup   = errors.New("hãy rời nhóm trước khi tự động hoàn thành")
	ErrAutoLoopTaken   = errors.New("nhiệm vụ đang làm dở, hoặc chưa đến lúc nhận lại")
	ErrAutoLoopMoney   = errors.New("không đủ bạc hoặc vàng")
	ErrAutoLoopRunning = errors.New("bạn đang tự động hoàn thành nhiệm vụ khác")
)

type AutoLoopView struct {
	Task, Rounds, BagSlots int
	Running                bool
	Elapsed, RoundTime     time.Duration
	Silver, Gold           int64
}

type AutoLoopResult struct {
	Task, Rounds int
	Finished     bool
	Left         time.Duration
	Char         *character.Character
	Exp          int64
	Spirit       int64
	OldLevel     int
	LevelUp      bool
	Pet          *pet.Pet
	PetLevelUp   bool
}

func (s *Service) ViewAutoLoop(ctx context.Context, charID int64, taskID int) (*AutoLoopView, error) {
	_, state, err := s.loadAutoLoop(ctx, charID)
	if err != nil {
		return nil, err
	}
	if state.Task > 0 {
		taskID = state.Task
	}
	task, ok := autoLoopTasks[taskID]
	if !ok {
		return nil, ErrAutoLoopClosed
	}
	view := &AutoLoopView{Task: task.id, Rounds: task.rounds, BagSlots: task.bagSlots, RoundTime: autoRoundTime, Silver: autoLoopSilver, Gold: autoLoopGold}
	if state.Task > 0 {
		view.Running, view.Elapsed = true, max(0, state.elapsed(time.Now()))
	}
	return view, nil
}

func (s *Service) AutoLoopRunning(ctx context.Context, charID int64) (bool, error) {
	_, state, err := s.loadAutoLoop(ctx, charID)
	return state.Task > 0, err
}

func (s *Service) mayAutoLoop(ctx context.Context, charID int64, task autoLoopTask, state autoLoopState) error {
	if state.Task > 0 {
		return ErrAutoLoopRunning
	}
	if task.id == autoPracticeTask && !state.Done[task.loopID] {
		return ErrAutoLoopFirst
	}
	if task.id == autoDivineTask {
		if s.autoLoops.right == nil {
			return ErrAutoLoopRight
		}
		allowed, err := s.autoLoops.right(ctx, charID, autoDivineRight)
		if err != nil {
			return fmt.Errorf("check VIP right: %w", err)
		}
		if !allowed {
			return ErrAutoLoopRight
		}
	}
	if s.autoLoops.inGroup != nil {
		grouped, err := s.autoLoops.inGroup(ctx, charID)
		if err != nil {
			return fmt.Errorf("check group: %w", err)
		}
		if grouped {
			return ErrAutoLoopGroup
		}
	}
	if can, _ := s.CanTakeLoop(ctx, charID, task.loopID); !can {
		return ErrAutoLoopTaken
	}
	return nil
}

func (s *Service) beginAutoLoop(ctx context.Context, charID int64, taskID int, start time.Time, silver, gold int64) (*character.Character, error) {
	task, ok := autoLoopTasks[taskID]
	if !ok {
		return nil, ErrAutoLoopClosed
	}
	version, state, err := s.loadAutoLoop(ctx, charID)
	if err != nil {
		return nil, err
	}
	if err := s.mayAutoLoop(ctx, charID, task, state); err != nil {
		return nil, err
	}
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("load character: %w", err)
	}
	if char.Money < silver || char.Gold < gold {
		return nil, ErrAutoLoopMoney
	}
	next := autoLoopState{Task: task.id, Start: start.UnixMilli(), Done: state.Done}
	if err := s.saveAutoLoop(ctx, charID, version, next); err != nil {
		return nil, err
	}
	char.Money -= silver
	char.Gold -= gold
	if err := s.charRepo.Update(ctx, char); err != nil {
		if undo := s.saveAutoLoop(ctx, charID, version+1, state); undo != nil {
			s.logger.Error("Failed to undo an auto loop start", zap.Int64("character_id", charID), zap.Error(undo))
		}
		return nil, fmt.Errorf("charge auto loop: %w", err)
	}
	taken := quest.NewLoopState(charID, task.loopID, nowMs())
	taken.Active = false
	if _, err := s.loopRepo.Upsert(ctx, taken); err != nil {
		s.logger.Error("Auto loop started without its waiting time", zap.Int64("character_id", charID), zap.Int("task", taskID), zap.Error(err))
	}
	return char, nil
}

func (s *Service) StartAutoLoop(ctx context.Context, charID int64, taskID int) (*character.Character, error) {
	return s.beginAutoLoop(ctx, charID, taskID, time.Now(), autoLoopSilver, 0)
}

func (s *Service) AutoLoopGold(ctx context.Context, charID int64) (int64, error) {
	_, state, err := s.loadAutoLoop(ctx, charID)
	if err != nil || state.Task == 0 {
		return 0, err
	}
	return autoLoopTasks[state.Task].goldLeft(state.elapsed(time.Now())), nil
}

func (s *Service) StopAutoLoop(ctx context.Context, charID int64, whenOver bool) (*AutoLoopResult, error) {
	return s.endAutoLoop(ctx, charID, whenOver, false)
}

func (s *Service) FinishAutoLoopByGold(ctx context.Context, charID int64, taskID int) (*AutoLoopResult, error) {
	_, state, err := s.loadAutoLoop(ctx, charID)
	if err != nil {
		return nil, err
	}
	if state.Task > 0 {
		return s.endAutoLoop(ctx, charID, false, true)
	}
	if _, err := s.beginAutoLoop(ctx, charID, taskID, time.Now().Add(-autoLoopTasks[taskID].length()), 0, autoLoopGold); err != nil {
		return nil, err
	}
	return s.endAutoLoop(ctx, charID, true, false)
}

func (s *Service) endAutoLoop(ctx context.Context, charID int64, whenOver, byGold bool) (*AutoLoopResult, error) {
	version, state, err := s.loadAutoLoop(ctx, charID)
	if err != nil {
		return nil, err
	}
	task, ok := autoLoopTasks[state.Task]
	if !ok {
		return nil, ErrAutoLoopClosed
	}
	elapsed := state.elapsed(time.Now())
	left := task.length() - elapsed
	if whenOver && left > 0 {
		return &AutoLoopResult{Task: task.id, Left: left}, nil
	}
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("load character: %w", err)
	}
	rounds, price := task.roundsAfter(elapsed), int64(0)
	if byGold {
		rounds, price = task.rounds, task.goldLeft(elapsed)
	}
	if char.Gold < price {
		return nil, ErrAutoLoopMoney
	}
	if err := s.saveAutoLoop(ctx, charID, version, state.stopped()); err != nil {
		return nil, err
	}
	char.Gold -= price
	return s.payAutoLoop(ctx, char, task, rounds)
}

func (s *Service) payAutoLoop(ctx context.Context, char *character.Character, task autoLoopTask, rounds int) (*AutoLoopResult, error) {
	result := &AutoLoopResult{Task: task.id, Rounds: rounds, Finished: rounds == task.rounds, Char: char, OldLevel: char.Level}
	var earned guild.Income
	for round := 1; round <= rounds; round++ {
		bonus := loopBonusFor(task.loopID, round)
		result.Exp += levelShare(predef.BasicGetExp, char.Level, bonus.exp)
		result.Spirit += bonus.spirit
		earned = sumIncome(earned, bonus.guild)
	}
	result.Spirit = s.buffedSpirit(ctx, char.ID, result.Spirit)
	earned = s.guildIncomeFor(ctx, char.ID, earned)
	char.GuildContrib += int(earned.Contribution)
	if points, ok := character.LookupGameKVAccessor(character.CurrencySpirituality); ok && result.Spirit > 0 {
		points.Set(char, points.Get(char)+result.Spirit)
	}
	if result.Exp > 0 {
		result.LevelUp = char.GainExperience(result.Exp)
	}
	if err := s.charRepo.Update(ctx, char); err != nil {
		s.logger.Error("Auto loop not paid", zap.Int64("character_id", char.ID), zap.Int("task", task.id), zap.Int("rounds", rounds), zap.Error(err))
		return nil, fmt.Errorf("pay auto loop: %w", err)
	}
	s.payGuildIncome(ctx, char.ID, earned)
	s.payAutoLoopPet(ctx, result)
	for round := 1; round <= rounds; round++ {
		s.recordLoop(ctx, char.ID, task.loopID, round)
	}
	if result.Finished {
		s.countDaily(ctx, char.ID, loopDailyKind(task.loopID))
	}
	s.logger.Info("Auto loop paid", zap.Int64("character_id", char.ID), zap.Int("task", task.id), zap.Int("rounds", rounds),
		zap.Int64("exp", result.Exp), zap.Int64("spirit", result.Spirit))
	return result, nil
}

func (s *Service) payAutoLoopPet(ctx context.Context, result *AutoLoopResult) {
	if s.petService == nil || result.Exp <= 0 {
		return
	}
	active, err := s.petService.GetActivePet(ctx, result.Char.ID)
	if err != nil || active == nil {
		return
	}
	grown, levelUp, err := s.petService.GainExperience(ctx, result.Char.ID, active.ID, result.Exp)
	if err != nil {
		s.logger.Warn("Auto loop pet not paid", zap.Int64("character_id", result.Char.ID), zap.Int64("pet_id", active.ID), zap.Error(err))
		return
	}
	result.Pet, result.PetLevelUp = grown, levelUp
}
