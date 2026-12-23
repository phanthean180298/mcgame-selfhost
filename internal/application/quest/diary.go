// Open-sourced by BaoLT

// Which finished quests count in the daily activity book. Loop quests count one per round, the 200 round
// quest at every fifty rounds, and dungeons at their last quest.
package quest

import (
	"context"

	"mcgame-server/internal/application/activity"
	"mcgame-server/internal/gamedata/predef"
)

const (
	longLoop          = 9
	longLoopStep      = 50
	longLoopFirstTask = 13
)

type Diary interface {
	Record(ctx context.Context, charID int64, task int)
}

var (
	loopDiary = map[int]int{
		2:  activity.DiaryGuildQuest,
		4:  activity.DiaryOrderQuest,
		5:  activity.DiaryPetQuest,
		6:  activity.DiaryPractice,
		7:  activity.DiaryDivineQuest,
		16: activity.DiaryDemonQuest,
	}
	npcDiary = map[int]int{
		280:  activity.DiaryLakeQuest,
		412:  activity.DiaryHerbQuest,
		1263: activity.DiaryFarmQuest,
	}
	dungeonDiary = map[int]int{5243: 21, 1463: 22, 3821: 23, 5188: 24, 3992: 25, 5452: 35}
)

func (s *Service) SetDiary(diary Diary) {
	s.diary = diary
}

func (s *Service) recordLoop(ctx context.Context, charID int64, loopID, round int) {
	if s.diary == nil {
		return
	}
	if task := loopDiary[loopID]; task > 0 {
		s.diary.Record(ctx, charID, task)
	}
	if loopID == longLoop && round%longLoopStep == 0 {
		s.diary.Record(ctx, charID, longLoopFirstTask+round/longLoopStep-1)
	}
}

func (s *Service) questDiary(questID int) int {
	if s.gameDataManager == nil {
		return 0
	}
	template := s.gameDataManager.GetQuest(questID)
	if template == nil {
		return 0
	}
	switch int(template.Type) {
	case predef.QuestTypeClass:
		return activity.DiaryClassQuest
	case predef.QuestTypeCallboard:
		return activity.DiaryBountyQuest
	case predef.QuestTypeDaily:
		if task := dungeonDiary[questID]; task > 0 {
			return task
		}
		return npcDiary[int(template.StartNPC)]
	}
	return 0
}

func (s *Service) recordQuest(ctx context.Context, charID int64, questID int) {
	if task := s.questDiary(questID); s.diary != nil && task > 0 {
		s.diary.Record(ctx, charID, task)
	}
}
