// Open-sourced by BaoLT

// Turns saved numbers and counters into one list of facts. A counter gives "kill:144" for one subject, "kill+" for the
// sum, "kill#" for how many different subjects and "day.steal^" for the best one. How long a run of days is, is worked
// out by the rule that asks for it.
package achievement

import (
	"slices"
	"strconv"
	"strings"
	"time"

	domainachievement "mcgame-server/internal/domain/achievement"
)

type facts struct {
	values map[string]int64
	days   map[string]map[int64]int64
	met    map[int]int64
}

func gather(saved map[string]int64, counts []domainachievement.Count) facts {
	all := facts{values: make(map[string]int64, len(saved)+len(counts)), days: map[string]map[int64]int64{}, met: map[int]int64{}}
	for fact, value := range saved {
		all.values[fact] = value
	}
	for _, count := range counts {
		if count.Kind == reqKind {
			all.met[int(count.Subject)] = count.N
			continue
		}
		if strings.HasPrefix(count.Kind, dayPrefix) {
			if all.days[count.Kind] == nil {
				all.days[count.Kind] = map[int64]int64{}
			}
			all.days[count.Kind][count.Subject] = count.N
			all.values[count.Kind+"^"] = max(all.values[count.Kind+"^"], count.N)
			continue
		}
		all.values[count.Kind+":"+strconv.FormatInt(count.Subject, 10)] = count.N
		all.values[count.Kind+"+"] += count.N
		all.values[count.Kind+"#"]++
	}
	for i, size := range bookSizes {
		if all.values["book:"+strconv.Itoa(i+1)] >= size {
			all.values["books_full"]++
		}
	}
	return all
}

func (f facts) longestRun(kind string, least int64) int64 {
	days := make([]int64, 0, len(f.days[kind]))
	for day, n := range f.days[kind] {
		if n >= least {
			days = append(days, day)
		}
	}
	slices.Sort(days)
	var best, run int64
	var before time.Time
	for _, day := range days {
		date := time.Date(int(day/10000), time.Month(day/100%100), int(day%100), 0, 0, 0, 0, time.UTC)
		if date.Equal(before.AddDate(0, 0, 1)) {
			run++
		} else {
			run = 1
		}
		before, best = date, max(best, run)
	}
	return best
}

func (r rule) value(f facts) int64 {
	if r.streak != "" {
		return f.longestRun(r.streak, r.perDay)
	}
	if r.every {
		reached := int64(0)
		for _, fact := range r.facts {
			if f.values[fact] >= r.need {
				reached++
			}
		}
		if reached == int64(len(r.facts)) {
			return r.need
		}
		return 0
	}
	best := int64(0)
	for _, fact := range r.facts {
		best = max(best, f.values[fact])
	}
	return best
}
