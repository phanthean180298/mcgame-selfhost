// Open-sourced by BaoLT

// Counters for what is saved nowhere else: beaten monsters, used items, catches, won fights. Counting only adds to a
// map in memory, so it costs nothing in a fight, and only monsters a rule asks for are counted; the numbers go to the database when the character is checked.
// Counts that must stand in a row of days get the day (yyyymmdd) as their subject, in kinds that start with "day.".
package achievement

import (
	"context"
	"strconv"
	"strings"
	"sync"
	"time"

	domainachievement "mcgame-server/internal/domain/achievement"
)

const (
	bestPrefix  = "best."
	dayPrefix   = "day."
	reqKind     = "req"
	daysKept    = 120
	taskKind    = "task"
	killKind    = "kill"
	classQuest  = 1
	bountyQuest = 2
	harvestTask = 27
)

var dayKinds = map[int]string{classQuest: dayPrefix + "class", bountyQuest: dayPrefix + "bounty", harvestTask: dayPrefix + "garden"}

var wantedKills = killsAskedFor()

func killsAskedFor() map[int64]bool {
	asked := map[int64]bool{}
	for _, one := range rules {
		for _, fact := range one.facts {
			if id, ok := strings.CutPrefix(fact, killKind+":"); ok {
				if creature, err := strconv.ParseInt(id, 10, 64); err == nil {
					asked[creature] = true
				}
			}
		}
	}
	return asked
}

type tallyKey struct {
	kind    string
	subject int64
}

type tally struct {
	mu      sync.Mutex
	waiting map[int64]map[tallyKey]int64
}

func (t *tally) add(charID int64, kind string, subject, n int64) {
	if charID <= 0 || n <= 0 {
		return
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.waiting == nil {
		t.waiting = make(map[int64]map[tallyKey]int64)
	}
	counts := t.waiting[charID]
	if counts == nil {
		counts = make(map[tallyKey]int64)
		t.waiting[charID] = counts
	}
	key := tallyKey{kind, subject}
	if strings.HasPrefix(kind, bestPrefix) {
		counts[key] = max(counts[key], n)
		return
	}
	counts[key] += n
}

func (t *tally) take(charID int64) []domainachievement.Count {
	t.mu.Lock()
	defer t.mu.Unlock()
	counts := make([]domainachievement.Count, 0, len(t.waiting[charID]))
	for key, n := range t.waiting[charID] {
		counts = append(counts, domainachievement.Count{Kind: key.kind, Subject: key.subject, N: n})
	}
	delete(t.waiting, charID)
	return counts
}

func (t *tally) characters() []int64 {
	t.mu.Lock()
	defer t.mu.Unlock()
	ids := make([]int64, 0, len(t.waiting))
	for id := range t.waiting {
		ids = append(ids, id)
	}
	return ids
}

func dayNumber(at time.Time) int64 {
	year, month, day := at.Date()
	return int64(year*10000 + int(month)*100 + day)
}

func (s *Service) Count(charID int64, kind string, subject, n int64) {
	if kind == killKind && !wantedKills[subject] {
		return
	}
	s.tally.add(charID, kind, subject, n)
}

func (s *Service) CountToday(charID int64, kind string, n int64) {
	s.tally.add(charID, dayPrefix+kind, dayNumber(s.now()), n)
}

func (s *Service) CountTask(charID int64, task int) {
	s.tally.add(charID, taskKind, int64(task), 1)
	if kind, ok := dayKinds[task]; ok {
		s.tally.add(charID, kind, dayNumber(s.now()), 1)
	}
}

func (s *Service) flush(ctx context.Context, charID int64) error {
	counts := s.tally.take(charID)
	if len(counts) == 0 {
		return nil
	}
	if err := s.repo.AddCounts(ctx, charID, counts, dayNumber(s.now().AddDate(0, 0, -daysKept))); err != nil {
		for _, count := range counts {
			s.tally.add(charID, count.Kind, count.Subject, count.N)
		}
		return err
	}
	return nil
}

func (s *Service) FlushAll(ctx context.Context) error {
	var failed error
	for _, charID := range s.tally.characters() {
		if err := s.flush(ctx, charID); err != nil {
			failed = err
		}
	}
	return failed
}
