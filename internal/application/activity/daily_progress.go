// Open-sourced by BaoLT

// Progress of the daily activity book ("năng nổ"): a finished task counts up to the limit of its template
// and pays its points once per count. Tasks without a template are counted without points, for the course.
package activity

import (
	"context"
	"fmt"
	"strconv"
	"time"

	"go.uber.org/zap"
)

const (
	DiaryClassQuest   = 1
	DiaryBountyQuest  = 2
	DiaryPractice     = 3
	DiaryDivineQuest  = 4
	DiaryGuildQuest   = 5
	DiaryLakeQuest    = 6
	DiaryHerbQuest    = 7
	DiaryFarmQuest    = 8
	DiaryDemonQuest   = 17
	DiaryOrderQuest   = 19
	DiaryPetQuest     = 20
	DiaryPetArena     = 26
	DiaryHarvest      = 27
	DiaryOnline       = 33
	DiaryMaze         = 36
	DiaryBossBook     = 37
	DiaryNineBoss     = 38
	DiaryWish         = 40
	DiaryTower        = 9
	DiaryTowerTimes   = 3
	DiaryTowerHard    = 12
	DiaryFriendFarm   = 28
	DiaryLogin        = 29
	DiaryGroup        = 34
	DiaryFairy        = 42
	DiaryEnergy       = 43
	DiaryFashion      = 44
	DiaryTreasure     = 45
	DiaryCards        = 46
	DiaryStarPalace   = 47
	DiaryCarving      = 48
	diaryUntracked    = 20
	diaryOnlineBlock  = 30 * 60
	daysInDiaryWeek   = 7
	mondayShiftInWeek = 6
)

type DiaryWeek struct {
	Points int
	Counts map[string]int
}

func (s *DailyActService) Record(ctx context.Context, charID int64, task int) {
	s.recordTimes(ctx, charID, task, 1)
}

func (s *DailyActService) RecordNext(ctx context.Context, charID int64, first, steps int) {
	record, err := s.repo.Get(ctx, charID, today())
	if err != nil {
		s.logger.Warn("daily activity not counted", zap.Int64("character_id", charID), zap.Int("task", first), zap.Error(err))
		return
	}
	for task := first; task < first+steps; task++ {
		if record.TaskCount(strconv.Itoa(task)) == 0 {
			s.Record(ctx, charID, task)
			return
		}
	}
}

func (s *DailyActService) recordTimes(ctx context.Context, charID int64, task, times int) {
	key := strconv.Itoa(task)
	limit, points := diaryUntracked, 0
	if template := s.lookupDiaryTemplate(key); template != nil {
		limit, points = int(template.Max), int(template.Act)
	}
	record, err := s.repo.Get(ctx, charID, today())
	if err != nil {
		s.logger.Warn("daily activity not counted", zap.Int64("character_id", charID), zap.Int("task", task), zap.Error(err))
		return
	}
	if limit > 0 {
		times = min(times, limit-record.TaskCount(key))
	}
	if times <= 0 {
		return
	}
	count, total, _, err := s.repo.IncrementTask(ctx, charID, today(), key, times, points*times)
	if err != nil {
		s.logger.Warn("daily activity not counted", zap.Int64("character_id", charID), zap.Int("task", task), zap.Error(err))
		return
	}
	s.broadcastUpdate(charID, key, count, total, points*times)
}

func (s *DailyActService) countOnline(ctx context.Context, charID int64) error {
	record, err := s.repo.Get(ctx, charID, today())
	if err != nil {
		return err
	}
	seconds, err := s.GetTodayOnlineSeconds(ctx, charID)
	if err != nil {
		return err
	}
	s.Record(ctx, charID, DiaryLogin)
	s.recordTimes(ctx, charID, DiaryOnline, int(seconds/diaryOnlineBlock)-record.TaskCount(strconv.Itoa(DiaryOnline)))
	return nil
}

func (s *DailyActService) Today(ctx context.Context, charID int64) (map[string]int, error) {
	record, err := s.repo.Get(ctx, charID, today())
	if err != nil {
		return nil, err
	}
	return record.TaskCounts, nil
}

func (s *DailyActService) Week(ctx context.Context, charID int64) (DiaryWeek, error) {
	now := today()
	week := DiaryWeek{Counts: map[string]int{}}
	for back := (int(now.Weekday()) + mondayShiftInWeek) % daysInDiaryWeek; back >= 0; back-- {
		record, err := s.repo.Get(ctx, charID, now.AddDate(0, 0, -back))
		if err != nil {
			return week, fmt.Errorf("read the activity week: %w", err)
		}
		week.Points += record.VitalityPoints
		for task, count := range record.TaskCounts {
			week.Counts[task] += count
		}
	}
	return week, nil
}

func DiaryWeekStart(now time.Time) time.Time {
	day := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	return day.AddDate(0, 0, -(int(now.Weekday())+mondayShiftInWeek)%daysInDiaryWeek)
}
