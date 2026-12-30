// The quests of a dungeon are daily, but a dungeon may be walked three times a day and a walk may pass midnight.
// While a walk is open its quests count as done only when they were done since the walk began.
package quest

import (
	"context"
	"slices"
	"time"

	"mcgame-server/internal/application/dungeon"
	"mcgame-server/internal/domain/quest"

	"go.uber.org/zap"
)

type DungeonRuns interface {
	Walks(ctx context.Context, charID int64, lasts time.Duration) (map[int]time.Time, error)
}

func (s *Service) SetDungeonRuns(runs DungeonRuns) { s.dungeonRuns = runs }

func (s *Service) dungeonRunsFor(ctx context.Context, charID int64, completed map[int]time.Time) map[int]time.Time {
	if s.dungeonRuns == nil {
		return nil
	}
	oldest := time.Now().Add(-dungeon.RunTime)
	groups := map[int]int{}
	for questID, completedAt := range completed {
		if plan, ok := dungeon.WithQuest(questID); ok && completedAt.After(oldest) {
			groups[questID] = plan.Group
		}
	}
	if len(groups) == 0 {
		return nil
	}
	walks, err := s.dungeonRuns.Walks(ctx, charID, dungeon.RunTime)
	if err != nil {
		s.logger.Warn("dungeon walks not read, quests count by day", zap.Int64("character_id", charID), zap.Error(err))
		return nil
	}
	starts := make(map[int]time.Time, len(groups))
	for questID, group := range groups {
		if start, open := walks[group]; open {
			starts[questID] = start
		}
	}
	return starts
}

func (s *Service) DropActive(ctx context.Context, charID int64, questIDs []int) ([]int, error) {
	dropped := make([]int, 0, len(questIDs))
	active, err := s.questRepo.FindActiveByCharacter(ctx, charID)
	if err != nil {
		return nil, err
	}
	wanted := make(map[int]bool, len(questIDs))
	for _, id := range questIDs {
		wanted[id] = true
	}
	for _, progress := range active {
		if progress == nil || !wanted[progress.QuestID] {
			continue
		}
		if err := s.questRepo.Delete(ctx, progress.ID); err != nil {
			return dropped, err
		}
		dropped = append(dropped, progress.QuestID)
	}
	return dropped, nil
}

func (s *Service) StillHunts(ctx context.Context, charID int64, questIDs []int, creatures map[int]bool) (bool, error) {
	active, err := s.questRepo.FindActiveByCharacter(ctx, charID)
	if err != nil {
		return false, err
	}
	wanted := make(map[int]bool, len(questIDs))
	for _, id := range questIDs {
		wanted[id] = true
	}
	for _, progress := range active {
		if progress == nil || !wanted[progress.QuestID] {
			continue
		}
		for _, objective := range progress.Objectives {
			if objective.Type == quest.ObjectiveKillMonster && creatures[objective.Target] && !objective.IsComplete() {
				return true, nil
			}
		}
	}
	return false, nil
}

func (s *Service) StillAsks(ctx context.Context, charID int64, questIDs []int, kind quest.ObjectiveType, target int) (bool, error) {
	active, err := s.GetActiveQuests(ctx, charID)
	if err != nil {
		return false, err
	}
	for _, progress := range active {
		if progress == nil || !slices.Contains(questIDs, progress.QuestID) {
			continue
		}
		for _, objective := range progress.Objectives {
			if objective.Type == kind && objective.Target == target && !objective.IsComplete() {
				return true, nil
			}
		}
	}
	return false, nil
}

func (s *Service) CountTouched(ctx context.Context, charID int64, npc int) error {
	_, err := s.UpdateObjectiveProgress(ctx, charID, quest.ObjectiveExploreArea, npc, 1)
	return err
}
