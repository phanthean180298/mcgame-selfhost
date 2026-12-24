// The saved state of an automatic palace run. It is saved only over the version that was read, so a run never
// starts, ends or pays twice. The chosen palace and difficulty are kept from the opening of the panel, because
// the client does not send the difficulty again when it starts the run.
package starinstance

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"mcgame-server/internal/domain/activity"
)

const (
	autoRunKey     = "star_auto_run"
	firstAutoTask  = 101
	autoFightTime  = 3 * time.Minute
	goldTimeShare  = 2 * time.Minute
	autoRunBagRoom = 1
)

type autoRunState struct {
	Sid    int   `json:"sid,omitempty"`
	Level  int   `json:"level,omitempty"`
	Fights int   `json:"fights,omitempty"`
	Start  int64 `json:"start,omitempty"`
	Cycle  int   `json:"cycle,omitempty"`
}

type autoRunParts struct {
	states  activity.States
	inGroup func(ctx context.Context, charID int64) (bool, error)
	busy    func(ctx context.Context, charID int64) (bool, error)
	pay     func(ctx context.Context, charID int64, sid, level int) (exp, money int64, err error)
}

func (s *Service) SetAutoRuns(states activity.States, inGroup, busy func(context.Context, int64) (bool, error), pay func(context.Context, int64, int, int) (int64, int64, error)) {
	s.autoRuns = autoRunParts{states: states, inGroup: inGroup, busy: busy, pay: pay}
}

func PalaceOfTask(taskID int) (int, bool) {
	sid := taskID - firstAutoTask + 1
	return sid, sid >= WarMapSidMin && sid <= WarMapSidMax
}

func TaskOfPalace(sid int) int { return firstAutoTask + sid - 1 }

func (r autoRunState) running() bool { return r.Fights > 0 }

func (r autoRunState) chosen() autoRunState { return autoRunState{Sid: r.Sid, Level: r.Level} }

func (r autoRunState) length() time.Duration { return time.Duration(r.Fights) * autoFightTime }

func (r autoRunState) elapsed(now time.Time) time.Duration {
	return max(0, time.Duration(now.UnixMilli()-r.Start)*time.Millisecond)
}

func (r autoRunState) fightsAfter(elapsed time.Duration) int {
	return min(int(elapsed/autoFightTime), r.Fights)
}

func goldFor(left time.Duration) int64 {
	return max(1, int64((left+goldTimeShare-1)/goldTimeShare))
}

func (s *Service) loadAutoRun(ctx context.Context, charID int64) (int, autoRunState, error) {
	var run autoRunState
	if s.autoRuns.states == nil {
		return 0, run, errors.New("star_instance: auto runs not configured")
	}
	version, raw, err := s.autoRuns.states.Get(ctx, charID, autoRunKey)
	if err != nil {
		return 0, run, fmt.Errorf("star_instance: load auto run: %w", err)
	}
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &run); err != nil {
			return 0, run, fmt.Errorf("star_instance: read auto run: %w", err)
		}
	}
	return version, run, nil
}

func (s *Service) saveAutoRun(ctx context.Context, charID int64, version int, run autoRunState) error {
	raw, err := json.Marshal(run)
	if err != nil {
		return fmt.Errorf("star_instance: write auto run: %w", err)
	}
	saved, err := s.autoRuns.states.Save(ctx, charID, autoRunKey, version, raw)
	if err != nil {
		return fmt.Errorf("star_instance: save auto run: %w", err)
	}
	if !saved {
		return ErrAutoRunBusy
	}
	return nil
}
