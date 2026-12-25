// Turns the numbers of each round into a score of 0 to 100 for one account. No sign is enough alone
// except an even pace held for a long time: the built-in Auto button is allowed, so being online for
// long only counts together with others at the same address who do the same thing at the same time.
// Addresses of our own network (Docker hides the real one) and addresses on the pass list are left out.
package watch

import (
	"time"

	"mcgame-server/pkg/clientaddr"
)

const (
	Round = 5 * time.Minute

	restThatEnds   = 30 * time.Minute
	steadyRounds   = 4
	steadyForLong  = 12
	crewSize       = 3
	crewRounds     = 6
	crewFewest     = 30
	crewDifference = 0.1

	pointsSteady     = 60
	pointsSteadyLong = 80
	pointsLong       = 30
	pointsCrew       = 30
	MostPoints       = 100
)

type Player struct {
	AccountID string
	Address   string
	Window    Window
}

type Rules struct {
	LongHours int
	Score     int
	Passed    map[string]bool
}

type Evidence struct {
	OnlineMinutes int     `json:"online_minutes"`
	SteadyMinutes int     `json:"steady_minutes"`
	Method        string  `json:"method,omitempty"`
	PauseMs       int64   `json:"pause_ms,omitempty"`
	SteadyShare   float64 `json:"steady_share,omitempty"`
	CrewMinutes   int     `json:"crew_minutes"`
	CrewSize      int     `json:"crew_size,omitempty"`
}

type Suspicion struct {
	AccountID string
	Score     int
	Evidence  Evidence
}

type habit struct {
	since, active time.Time
	steady, crew  int
	crewSize      int
	last          Window
}

type Judge struct {
	habits map[string]habit
}

func NewJudge() *Judge { return &Judge{habits: map[string]habit{}} }

func (j *Judge) Judge(now time.Time, players []Player, rules Rules) []Suspicion {
	for id, one := range j.habits {
		if now.Sub(one.active) >= restThatEnds {
			delete(j.habits, id)
		}
	}
	crews := crewsOf(players, rules.Passed)
	var found []Suspicion
	for _, player := range players {
		if player.Window.Calls == 0 {
			continue
		}
		one, known := j.habits[player.AccountID]
		if !known {
			one = habit{since: now.Add(-Round)}
		}
		one = one.after(now, player.Window, crews[player.AccountID])
		j.habits[player.AccountID] = one
		if score := one.score(now, rules.LongHours); rules.Score > 0 && score >= rules.Score {
			found = append(found, Suspicion{AccountID: player.AccountID, Score: score, Evidence: one.evidence(now)})
		}
	}
	return found
}

func (h habit) after(now time.Time, window Window, crew int) habit {
	h.active = now
	if window.IsSteady() {
		h.steady, h.last = h.steady+1, window
	} else {
		h.steady = 0
	}
	if crew >= crewSize {
		h.crew, h.crewSize = h.crew+1, crew
	} else {
		h.crew = 0
	}
	return h
}

func (h habit) score(now time.Time, longHours int) int {
	score := 0
	switch {
	case h.steady >= steadyForLong:
		score += pointsSteadyLong
	case h.steady >= steadyRounds:
		score += pointsSteady
	}
	if longHours > 0 && now.Sub(h.since) >= time.Duration(longHours)*time.Hour {
		score += pointsLong
	}
	if h.crew >= crewRounds {
		score += pointsCrew
	}
	return min(score, MostPoints)
}

func (h habit) evidence(now time.Time) Evidence {
	minutes := int(Round / time.Minute)
	evidence := Evidence{
		OnlineMinutes: int(now.Sub(h.since) / time.Minute),
		SteadyMinutes: h.steady * minutes,
		CrewMinutes:   h.crew * minutes,
	}
	if h.steady > 0 {
		evidence.Method, evidence.PauseMs, evidence.SteadyShare = h.last.Method, h.last.Pause.Milliseconds(), h.last.Steady
	}
	if h.crew > 0 {
		evidence.CrewSize = h.crewSize
	}
	return evidence
}

func crewsOf(players []Player, passed map[string]bool) map[string]int {
	type work struct{ address, method string }
	together := map[work][]Player{}
	for _, player := range players {
		if player.Window.Pauses < crewFewest || passed[player.Address] || !clientaddr.IsPublic(player.Address) {
			continue
		}
		key := work{player.Address, player.Window.Method}
		together[key] = append(together[key], player)
	}
	sizes := map[string]int{}
	for _, group := range together {
		if len(group) < crewSize {
			continue
		}
		for _, one := range group {
			for _, other := range group {
				if isAlike(one.Window.Pauses, other.Window.Pauses) {
					sizes[one.AccountID]++
				}
			}
		}
	}
	return sizes
}

func isAlike(one, other int) bool {
	return float64(max(one, other)-min(one, other)) <= crewDifference*float64(max(one, other))
}
