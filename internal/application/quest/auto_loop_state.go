// The saved state of the loop quests that run on their own: the run that is on, and which loops the character has
// finished by hand. A step is saved only over the version that was read, so nothing starts, ends or pays twice.
package quest

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"time"

	"mcgame-server/internal/domain/activity"

	"go.uber.org/zap"
)

const (
	autoLoopKey      = "auto_loop"
	autoLoopTries    = 3
	autoRoundTime    = 90 * time.Second
	autoPracticeTask = 51
	autoDivineTask   = 52
	autoDivineRight  = 33
	autoLoopSilver   = 200000
	autoLoopGold     = 20
)

var errAutoLoopBusy = errors.New("thao tác quá nhanh, hãy thử lại")

type autoLoopTask struct {
	id, loopID, rounds, bagSlots int
}

var autoLoopTasks = map[int]autoLoopTask{
	autoPracticeTask: {id: autoPracticeTask, loopID: practiceLoop, rounds: 20},
	autoDivineTask:   {id: autoDivineTask, loopID: divineLoop, rounds: 10, bagSlots: 1},
}

func (t autoLoopTask) length() time.Duration { return time.Duration(t.rounds) * autoRoundTime }

func (t autoLoopTask) roundsAfter(elapsed time.Duration) int {
	return max(0, min(int(elapsed/autoRoundTime), t.rounds))
}

func (t autoLoopTask) goldLeft(elapsed time.Duration) int64 {
	left := max(0, t.length()-elapsed)
	return (autoLoopGold*int64(left) + int64(t.length()) - 1) / int64(t.length())
}

type autoLoopState struct {
	Task  int          `json:"task,omitempty"`
	Start int64        `json:"start,omitempty"`
	Done  map[int]bool `json:"done,omitempty"`
}

func (a autoLoopState) elapsed(now time.Time) time.Duration {
	return time.Duration(now.UnixMilli()-a.Start) * time.Millisecond
}

func (a autoLoopState) stopped() autoLoopState { return autoLoopState{Done: a.Done} }

type autoLoopParts struct {
	states  activity.States
	inGroup func(ctx context.Context, charID int64) (bool, error)
	right   func(ctx context.Context, charID int64, rightID int) (bool, error)
}

func (s *Service) SetAutoLoops(states activity.States, inGroup func(context.Context, int64) (bool, error), right func(context.Context, int64, int) (bool, error)) {
	s.autoLoops = autoLoopParts{states: states, inGroup: inGroup, right: right}
}

func (s *Service) loadAutoLoop(ctx context.Context, charID int64) (int, autoLoopState, error) {
	var state autoLoopState
	if s.autoLoops.states == nil {
		return 0, state, errors.New("auto loops not configured")
	}
	version, raw, err := s.autoLoops.states.Get(ctx, charID, autoLoopKey)
	if err != nil {
		return 0, state, fmt.Errorf("load auto loop: %w", err)
	}
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &state); err != nil {
			return 0, state, fmt.Errorf("read auto loop: %w", err)
		}
	}
	return version, state, nil
}

func (s *Service) saveAutoLoop(ctx context.Context, charID int64, version int, state autoLoopState) error {
	raw, err := json.Marshal(state)
	if err != nil {
		return fmt.Errorf("write auto loop: %w", err)
	}
	saved, err := s.autoLoops.states.Save(ctx, charID, autoLoopKey, version, raw)
	if err != nil {
		return fmt.Errorf("save auto loop: %w", err)
	}
	if !saved {
		return errAutoLoopBusy
	}
	return nil
}

func (s *Service) autoLoopRuns(ctx context.Context, charID int64, loopID int) bool {
	if s.autoLoops.states == nil {
		return false
	}
	_, state, err := s.loadAutoLoop(ctx, charID)
	if err != nil {
		s.logger.Warn("Failed to load the auto loop", zap.Int64("character_id", charID), zap.Error(err))
		return true
	}
	return state.Task > 0 && autoLoopTasks[state.Task].loopID == loopID
}

func (s *Service) rememberLoopDone(ctx context.Context, charID int64, loopID int) {
	if s.autoLoops.states == nil {
		return
	}
	for range autoLoopTries {
		version, state, err := s.loadAutoLoop(ctx, charID)
		if err == nil && state.Done[loopID] {
			return
		}
		if err == nil {
			done := maps.Clone(state.Done)
			if done == nil {
				done = map[int]bool{}
			}
			done[loopID] = true
			state.Done = done
			err = s.saveAutoLoop(ctx, charID, version, state)
		}
		if err == nil {
			return
		}
		if !errors.Is(err, errAutoLoopBusy) {
			s.logger.Warn("Failed to remember a finished loop", zap.Int64("character_id", charID), zap.Int("loop_id", loopID), zap.Error(err))
			return
		}
	}
}
