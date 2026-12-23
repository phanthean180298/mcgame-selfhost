// Who may enter when the server is full. An account that finds no place gets a number and keeps it
// while it asks again at least every keepPlace. An account that was playing within returnTime goes
// to the front, so a lost connection does not cost the place. The queue lives in memory: after a
// restart nobody is waiting.
package admission

import (
	"sync"
	"time"
)

const (
	keepPlace  = 45 * time.Second
	returnTime = 5 * time.Minute
	enterTime  = 30 * time.Second
	maxWaiting = 20_000
)

type waiting struct {
	account string
	asked   time.Time
}

type Queue struct {
	now     func() time.Time
	online  func() map[string]struct{}
	mu      sync.Mutex
	line    []waiting
	left    map[string]time.Time
	invited map[string]time.Time
}

func NewQueue(online func() map[string]struct{}) *Queue {
	return &Queue{now: time.Now, online: online, left: map[string]time.Time{}, invited: map[string]time.Time{}}
}

func (q *Queue) Left(account string) {
	if account == "" {
		return
	}
	q.mu.Lock()
	defer q.mu.Unlock()
	now := q.now()
	q.forgetLeft(now)
	q.left[account] = now
}

func (q *Queue) Enter(account string, limit int) (position int) {
	if limit <= 0 {
		return 0
	}
	online := q.online()
	q.mu.Lock()
	defer q.mu.Unlock()
	now := q.now()
	q.forget(now, online)
	if _, playing := online[account]; playing {
		return 0
	}
	if _, called := q.invited[account]; called {
		return 0
	}
	place := q.join(account, now)
	if place < limit-len(online)-len(q.invited) {
		q.line = append(q.line[:place:place], q.line[place+1:]...)
		q.invited[account] = now
		return 0
	}
	return place + 1
}

func (q *Queue) join(account string, now time.Time) int {
	for i := range q.line {
		if q.line[i].account == account {
			q.line[i].asked = now
			return i
		}
	}
	one := waiting{account: account, asked: now}
	if _, returning := q.left[account]; returning {
		delete(q.left, account)
		q.line = append([]waiting{one}, q.line...)
		return 0
	}
	if len(q.line) >= maxWaiting {
		q.line = q.line[:maxWaiting-1]
	}
	q.line = append(q.line, one)
	return len(q.line) - 1
}

func (q *Queue) forget(now time.Time, online map[string]struct{}) {
	kept := make([]waiting, 0, len(q.line))
	for _, one := range q.line {
		if now.Sub(one.asked) <= keepPlace {
			kept = append(kept, one)
		}
	}
	q.line = kept
	q.forgetLeft(now)
	for account, at := range q.invited {
		if _, playing := online[account]; playing || now.Sub(at) > enterTime {
			delete(q.invited, account)
		}
	}
}

func (q *Queue) forgetLeft(now time.Time) {
	for account, at := range q.left {
		if now.Sub(at) > returnTime {
			delete(q.left, account)
		}
	}
}
