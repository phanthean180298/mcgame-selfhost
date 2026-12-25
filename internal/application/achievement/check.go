// Open-sourced by BaoLT

// Checks a character against the rules. A requirement that was met once stays met, even if the item is sold later. An
// achievement is finished when all its requirements are met; one with a requirement the server cannot count never is.
// The points of finished achievements are themselves a fact, so the check goes round until nothing new comes.
// told keeps what the player was shown last, so only what changed is sent again.
// Watch does this for everybody online, one character after the other, so it uses one database connection at most.
package achievement

import (
	"context"
	"slices"
	"sync"
	"time"

	domainachievement "mcgame-server/internal/domain/achievement"

	"go.uber.org/zap"
)

const watchEvery = 2 * time.Minute

type want struct {
	id  int
	num int64
}

type goal struct {
	id    int
	award int64
	wants []want
}

type Shown struct {
	Done     int64
	Progress int64
}

func (s Shown) DTO() map[string]interface{} {
	return map[string]interface{}{"done": s.Done, "progress": s.Progress}
}

type Checked struct {
	Shown    map[int]Shown
	Changed  []int
	Met      []int
	Finished []int
	Points   int64
}

func (s *Service) goals() []goal {
	s.boardOnce.Do(func() {
		if s.gameDataManager == nil {
			return
		}
		for _, template := range s.gameDataManager.GetAllAchievements() {
			if template.Enable != 1 {
				continue
			}
			one := goal{id: int(template.ID), award: int64(template.Award)}
			for _, requirement := range s.gameDataManager.GetAchievementRequiresByAchievementID(one.id) {
				one.wants = append(one.wants, want{id: int(requirement.ID), num: int64(requirement.Num)})
			}
			s.board = append(s.board, one)
		}
	})
	return s.board
}

func (s *Service) Check(ctx context.Context, charID int64) (Checked, error) {
	lock, _ := s.checking.LoadOrStore(charID, &sync.Mutex{})
	lock.(*sync.Mutex).Lock()
	defer lock.(*sync.Mutex).Unlock()

	if err := s.flush(ctx, charID); err != nil {
		return Checked{}, err
	}
	saved, err := s.repo.Facts(ctx, charID)
	if err != nil {
		return Checked{}, err
	}
	counts, err := s.repo.Counts(ctx, charID)
	if err != nil {
		return Checked{}, err
	}
	rows, err := s.repo.GetProgressByCharacter(ctx, charID)
	if err != nil {
		return Checked{}, err
	}
	finished := make(map[int]bool, len(rows))
	for _, row := range rows {
		finished[int(row.AchievementID)] = row.IsCompleted
	}
	at := s.now()
	checked := judge(s.goals(), gather(saved, counts), finished, at.UnixMilli())
	if err := s.keep(ctx, charID, &checked, at); err != nil {
		return Checked{}, err
	}
	before, _ := s.told.Swap(charID, checked.Shown)
	old, _ := before.(map[int]Shown)
	for id, shown := range checked.Shown {
		if old[id] != shown {
			checked.Changed = append(checked.Changed, id)
		}
	}
	return checked, nil
}

func judge(goals []goal, all facts, finished map[int]bool, now int64) Checked {
	checked := Checked{Shown: map[int]Shown{}}
	for _, one := range goals {
		if finished[one.id] {
			checked.Points += one.award
		}
	}
	for again := true; again; {
		again = false
		all.values["points"] = checked.Points
		for _, one := range goals {
			met := 0
			for _, need := range one.wants {
				if checked.look(need, all, now) {
					met++
				}
			}
			if finished[one.id] || met == 0 || met < len(one.wants) {
				continue
			}
			finished[one.id], again = true, true
			checked.Finished = append(checked.Finished, one.id)
			checked.Points += one.award
		}
	}
	return checked
}

func (c *Checked) look(need want, all facts, now int64) bool {
	done, met := all.met[need.id]
	one, known := rules[need.id]
	value := int64(0)
	if known {
		value = one.value(all)
	}
	if !met && known && value >= one.need {
		all.met[need.id], done, met = now, now, true
		c.Met = append(c.Met, need.id)
	}
	switch {
	case met:
		c.Shown[need.id] = Shown{Done: done, Progress: max(need.num, 1)}
	case need.num > 0 && value > 0:
		c.Shown[need.id] = Shown{Progress: min(value, need.num)}
	}
	return met
}

func (s *Service) keep(ctx context.Context, charID int64, checked *Checked, at time.Time) error {
	if len(checked.Met) > 0 {
		marks := make([]domainachievement.Count, len(checked.Met))
		for i, id := range checked.Met {
			marks[i] = domainachievement.Count{Kind: reqKind, Subject: int64(id), N: at.UnixMilli()}
		}
		if err := s.repo.AddCounts(ctx, charID, marks, 0); err != nil {
			return err
		}
	}
	if len(checked.Finished) == 0 {
		return nil
	}
	finished, err := s.repo.Finish(ctx, charID, checked.Finished, at)
	checked.Finished = finished
	return err
}

func (s *Service) Watch(ctx context.Context, online func() []int64, tell func(charID int64, checked Checked)) {
	ticker := time.NewTicker(watchEvery)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.checkAll(ctx, online(), tell)
		}
	}
}

func (s *Service) checkAll(ctx context.Context, online []int64, tell func(charID int64, checked Checked)) {
	for _, charID := range online {
		checked, err := s.Check(ctx, charID)
		if err != nil {
			s.logger.Error("achievements not checked", zap.Int64("character_id", charID), zap.Error(err))
			continue
		}
		tell(charID, checked)
	}
	s.told.Range(func(charID, _ any) bool {
		if !slices.Contains(online, charID.(int64)) {
			s.told.Delete(charID)
		}
		return true
	})
	if err := s.FlushAll(ctx); err != nil {
		s.logger.Error("achievement counts not saved, kept for the next round", zap.Error(err))
	}
}
