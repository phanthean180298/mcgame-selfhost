// Whether saving players works: the last round ended in time and stored everyone it had to.
package center

import (
	"context"
	"fmt"
	"time"
)

const lateRounds = 3

type saveRound struct {
	at      time.Time
	unsaved int
	err     error
}

func (s *Service) recordRound(stats *SaveStats, err error) {
	round := saveRound{at: time.Now(), err: err}
	if stats != nil {
		round.unsaved = stats.DirtyCount - stats.SavedCount
	}
	s.roundMu.Lock()
	defer s.roundMu.Unlock()
	s.lastRound = round
}

func (s *Service) Healthy(context.Context) error {
	s.roundMu.Lock()
	round := s.lastRound
	s.roundMu.Unlock()
	switch {
	case round.err != nil:
		return fmt.Errorf("last save round: %w", round.err)
	case round.unsaved > 0:
		return fmt.Errorf("last save round left %d players unsaved", round.unsaved)
	case time.Since(round.at) > lateRounds*s.persistInterval:
		return fmt.Errorf("no save round since %s", round.at.Format(time.RFC3339))
	default:
		return nil
	}
}
