// Open-sourced by BaoLT

// Achievements of a character: what the login panel shows, and taking a reward. The number a requirement shows is
// "progress"; "done" is the time it was met. The client draws a requirement without a number as fulfilled as soon as
// either is above zero, so such a requirement is left out until it is met.
package achievement

import (
	"context"
	"errors"
	"strconv"
	"sync"
	"time"

	domainachievement "mcgame-server/internal/domain/achievement"
	"mcgame-server/internal/gamedata"

	"go.uber.org/zap"
)

const leastClientTime = 1000000

var (
	ErrNotFinished = errors.New("achievement is not finished or its reward is already taken")
	errNoStore     = errors.New("achievement repository not configured")
)

type Service struct {
	repo            domainachievement.Repository
	gameDataManager *gamedata.Manager
	logger          *zap.Logger
	tally           tally
	now             func() time.Time
	boardOnce       sync.Once
	board           []goal
	checking        sync.Map
	told            sync.Map
}

func NewService(repo domainachievement.Repository, logger *zap.Logger) *Service {
	if logger == nil {
		logger = zap.NewNop()
	}
	return &Service{repo: repo, logger: logger, now: time.Now}
}

func (s *Service) SetGameDataManager(manager *gamedata.Manager) {
	s.gameDataManager = manager
}

func (s *Service) LoadSnapshot(ctx context.Context, charID int64) (domainachievement.Snapshot, error) {
	snapshot := domainachievement.Snapshot{
		AchieveLog:          map[string]interface{}{},
		AchieveReqLog:       map[string]interface{}{},
		TakeAchieveAwardLog: map[string]interface{}{},
	}
	if s.repo == nil {
		return snapshot, nil
	}
	checked, err := s.Check(ctx, charID)
	if err != nil {
		s.logger.Error("achievements not checked at login", zap.Int64("character_id", charID), zap.Error(err))
	}
	for id, shown := range checked.Shown {
		snapshot.AchieveReqLog[strconv.Itoa(id)] = shown.DTO()
	}
	rows, err := s.repo.GetProgressByCharacter(ctx, charID)
	if err != nil {
		return snapshot, err
	}
	for _, row := range rows {
		key := strconv.FormatInt(row.AchievementID, 10)
		if row.IsCompleted {
			snapshot.AchieveLog[key] = finishTime(row.CompletedAt)
			snapshot.AchievementPoints += s.points(row.AchievementID)
		}
		if row.IsClaimed {
			snapshot.TakeAchieveAwardLog[key] = 1
		}
	}
	return snapshot, nil
}

func (s *Service) Claim(ctx context.Context, charID, achievementID int64) error {
	if s.repo == nil {
		return errNoStore
	}
	claimed, err := s.repo.SetClaimed(ctx, charID, achievementID, true)
	if err != nil {
		return err
	}
	if !claimed {
		return ErrNotFinished
	}
	return nil
}

func (s *Service) GiveBack(ctx context.Context, charID, achievementID int64) error {
	_, err := s.repo.SetClaimed(ctx, charID, achievementID, false)
	return err
}

func finishTime(at *time.Time) int64 {
	if at == nil {
		return leastClientTime
	}
	return max(at.UnixMilli(), leastClientTime)
}

func (s *Service) points(achievementID int64) int {
	if s.gameDataManager == nil {
		return 0
	}
	template := s.gameDataManager.GetAchievement(int(achievementID))
	if template == nil {
		return 0
	}
	return int(template.Award)
}
