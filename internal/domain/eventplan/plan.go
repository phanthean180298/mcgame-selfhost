// When each timed event of the game runs. The hours below are the ones the game started with; the table
// public.event_schedule replaces them while the server runs, and an event without a row keeps them.
// Stopping an event closes its running session at that moment: every event then ends as it does when its hour is over,
// so prizes already won are paid. A session that would have opened before LiveFrom does not count, so an event that is
// switched on in the middle of its hour waits for the next one.
// Near is true from some time before the opening until some time after the end, on the day of the session at the latest.
// SecretPassage: the client says nine in the evening, every day (GAMEPREDEF_S 347). It names no end, one hour is chosen.
// TreasureArena: the handbook says Saturday, 19:00 to 20:10.
package eventplan

import (
	"slices"
	"sync/atomic"
	"time"
)

const (
	WorldBoss     = "world_boss"
	Arena         = "arena"
	Tula          = "tula"
	Mirage        = "mirage"
	GemPlaza      = "gem_plaza"
	TripleTown    = "triple_town"
	DemonHall     = "demon_hall"
	Pirates       = "pirates"
	Spirits       = "spirits"
	GuildRaid     = "guild_bandits"
	Quiz          = "quiz"
	Mushrooms     = "mushrooms"
	SecretPassage = "secret_passage"
	TreasureArena = "treasure_arena"
	daysPerWeek   = 7
)

var Zone = time.FixedZone("ICT", 7*60*60)

type Plan struct {
	Days       []time.Weekday
	Opens      []int
	Length     int
	EveryWeeks int
	FirstDay   time.Time
	From       time.Time
	Until      time.Time
	LiveFrom   time.Time
	StoppedAt  time.Time
}

type Session struct {
	Open, Close time.Time
}

func at(hour, minute int) int { return hour*60 + minute }

func everyDay() []time.Weekday {
	return []time.Weekday{time.Monday, time.Tuesday, time.Wednesday, time.Thursday, time.Friday, time.Saturday, time.Sunday}
}

func day(year int, month time.Month, date int) time.Time {
	return time.Date(year, month, date, 0, 0, 0, 0, Zone)
}

var defaults = map[string]Plan{
	WorldBoss:  {Days: []time.Weekday{time.Monday, time.Wednesday, time.Friday}, Opens: []int{at(14, 30)}, Length: 30},
	Arena:      {Days: []time.Weekday{time.Sunday}, Opens: []int{at(18, 50)}, Length: 70},
	Tula:       {Days: []time.Weekday{time.Saturday}, Opens: []int{at(15, 30)}, Length: 150},
	Mirage:     {Days: []time.Weekday{time.Sunday}, Opens: []int{at(14, 0)}, Length: 90, EveryWeeks: 2, FirstDay: day(2026, 12, 20)},
	GemPlaza:   {Days: []time.Weekday{time.Sunday}, Opens: []int{at(14, 0)}, Length: 90, EveryWeeks: 2, FirstDay: day(2026, 12, 27)},
	TripleTown: {Days: []time.Weekday{time.Saturday}, Opens: []int{at(12, 30)}, Length: 90},
	DemonHall:  {Days: everyDay(), Opens: []int{at(13, 0)}, Length: 60},
	Pirates: {Days: []time.Weekday{time.Monday, time.Tuesday, time.Wednesday, time.Thursday, time.Sunday},
		Opens: []int{at(19, 0)}, Length: 60},
	Spirits:       {Days: []time.Weekday{time.Saturday}, Opens: []int{at(19, 0)}, Length: 60},
	GuildRaid:     {Days: everyDay(), Opens: []int{at(12, 0), at(14, 0), at(16, 0), at(18, 0), at(20, 0)}, Length: 60},
	Quiz:          {Days: everyDay(), Opens: []int{at(12, 25), at(19, 55)}, Length: 15},
	Mushrooms:     {Days: []time.Weekday{time.Tuesday, time.Thursday, time.Saturday, time.Sunday}, Opens: []int{at(15, 0)}, Length: 30},
	SecretPassage: {Days: everyDay(), Opens: []int{at(21, 0)}, Length: 60},
	TreasureArena: {Days: []time.Weekday{time.Saturday}, Opens: []int{at(19, 0)}, Length: 70},
}

var current atomic.Pointer[map[string]Plan]

func Set(plans map[string]Plan) {
	merged := make(map[string]Plan, len(defaults))
	for code, plan := range defaults {
		merged[code] = plan
	}
	for code, plan := range plans {
		if _, known := defaults[code]; known {
			merged[code] = plan
		}
	}
	current.Store(&merged)
}

func Reset() { current.Store(nil) }

func Defaults() map[string]Plan {
	copied := make(map[string]Plan, len(defaults))
	for code, plan := range defaults {
		copied[code] = plan
	}
	return copied
}

func Of(code string) Plan {
	if plans := current.Load(); plans != nil {
		return (*plans)[code]
	}
	return defaults[code]
}

func (p Plan) Stopped() bool { return !p.StoppedAt.IsZero() }

func (p Plan) runsOn(date time.Time) bool {
	if !slices.Contains(p.Days, date.Weekday()) || date.Before(p.From) || (!p.Until.IsZero() && date.After(p.Until)) {
		return false
	}
	if p.EveryWeeks <= 1 {
		return true
	}
	weeks := int(monday(date).Sub(monday(p.FirstDay.In(Zone))).Hours()) / (24 * daysPerWeek)
	return weeks%p.EveryWeeks == 0
}

func monday(date time.Time) time.Time {
	return date.AddDate(0, 0, -(int(date.Weekday())+daysPerWeek-1)%daysPerWeek)
}

func (p Plan) Last(now time.Time) (Session, bool) {
	now = now.In(Zone)
	date := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, Zone)
	if !p.runsOn(date) {
		return Session{}, false
	}
	found := Session{}
	for _, minute := range p.Opens {
		open := date.Add(time.Duration(minute) * time.Minute)
		if now.Before(open) || open.Before(p.LiveFrom) || open.Before(found.Open) || (p.Stopped() && !open.Before(p.StoppedAt)) {
			continue
		}
		found = Session{Open: open, Close: open.Add(time.Duration(p.Length) * time.Minute)}
		if p.Stopped() && p.StoppedAt.Before(found.Close) {
			found.Close = p.StoppedAt
		}
	}
	return found, !found.Open.IsZero()
}

func Last(code string, now time.Time) (Session, bool) { return Of(code).Last(now) }

func Running(code string, now time.Time) bool {
	session, opened := Last(code, now)
	return opened && now.Before(session.Close)
}

func Near(code string, now time.Time, lead, stay time.Duration) bool {
	if session, opened := Last(code, now); opened && now.Before(session.Close.Add(stay)) {
		return true
	}
	next, opens := Last(code, now.Add(lead))
	return opens && now.Before(next.Close)
}
