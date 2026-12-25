// Open-sourced by BaoLT

// The diary of the day hears of every finished activity already, so the achievements listen to the same calls. The
// diary stops at the number it rewards per day, the counters here do not.
package achievement

import "context"

type Diary interface {
	Record(ctx context.Context, charID int64, task int)
}

type listeningDiary struct {
	diary   Diary
	service *Service
}

func (l listeningDiary) Record(ctx context.Context, charID int64, task int) {
	l.service.CountTask(charID, task)
	l.diary.Record(ctx, charID, task)
}

func (s *Service) Listen(diary Diary) Diary {
	return listeningDiary{diary: diary, service: s}
}
