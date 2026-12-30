// When the people of the events stand on their maps. The rows below are the ones the game started with; the table
// public.npc_schedule replaces them while the server runs, and a person without a row follows the field `at` of the data.
// Event: from Lead minutes before the opening until Stay minutes after the end, on the day of the event at the latest.
// Hours: every day from Open, for Length minutes, past midnight too. Dates: From and Until, both days included.
// Away: a person who is gone for a while inside those times, as a secret merchant that was found.
// Random: another place of the map each time the person appears.
//
// Sources of the rows. The six traders of goods: hours, maps and stones of an old player guide
// (hly.com/zixun/z-24869.html) equal the data; it names no end, so each stands until the next one comes. The people of
// the secret merchant stay away until the event has its prizes. The people of events that this server does not have stay away.
package npcplan

import (
	"maps"
	"sync/atomic"
	"time"

	"mcgame-server/internal/domain/eventplan"
)

type Mode string

const (
	Data   Mode = "data"
	Event  Mode = "event"
	Hours  Mode = "hours"
	Dates  Mode = "dates"
	Always Mode = "always"
	Off    Mode = "off"

	leadMinutes = 30
	untilNight  = 1439
	dayMinutes  = 24 * 60
	fishing     = "fishing"
)

type Plan struct {
	Mode   Mode
	Event  string
	Lead   int
	Stay   int
	Open   int
	Length int
	From   time.Time
	Until  time.Time
	Random bool
}

func follows(event string, stay int) Plan {
	return Plan{Mode: Event, Event: event, Lead: leadMinutes, Stay: stay}
}

func trader(openHour, hours int) Plan {
	return Plan{Mode: Hours, Open: openHour * 60, Length: hours * 60, Random: true}
}

var defaults = func() map[int]Plan {
	rows := map[int]Plan{
		41: trader(8, 2), 42: trader(10, 4), 43: trader(14, 4), 44: trader(18, 4), 45: trader(22, 2), 46: trader(0, 8),
		47: {Mode: Data}, 211: {Mode: Data},
		61: follows(eventplan.SecretPassage, 0), 928: {Mode: Off}, 1124: {Mode: Off}, 1727: {Mode: Off},
		938: follows(eventplan.WorldBoss, 0), 1572: follows(fishing, 0), 1776: follows(eventplan.DemonHall, 0),
		1799: follows(eventplan.Arena, 0), 2071: follows(eventplan.Mirage, untilNight), 2525: follows(eventplan.Spirits, untilNight),
	}
	for _, id := range append(Merchants(), 82, 83) {
		rows[id] = Plan{Mode: Off, Random: true}
	}
	return rows
}()

func Merchants() []int {
	ids := []int{85, 86, 87}
	for id := 62; id <= 81; id++ {
		ids = append(ids, id)
	}
	return ids
}

var current atomic.Pointer[map[int]Plan]

func Set(plans map[int]Plan) {
	merged := Defaults()
	maps.Copy(merged, plans)
	current.Store(&merged)
}

func Reset() { current.Store(nil) }

func Defaults() map[int]Plan { return maps.Clone(defaults) }

func Of(id int) (Plan, bool) {
	plans := defaults
	if set := current.Load(); set != nil {
		plans = *set
	}
	plan, known := plans[id]
	return plan, known
}

func InUse(id int) bool {
	plan, known := Of(id)
	return known && plan.Mode != Off
}

func Hidden(id int, now time.Time) bool {
	plan, known := Of(id)
	return known && plan.Mode != Data && (isAway(id) || !plan.Shown(now))
}

func (p Plan) Shown(now time.Time) bool {
	now = now.In(eventplan.Zone)
	switch p.Mode {
	case Off:
		return false
	case Event:
		return eventplan.Near(p.Event, now, time.Duration(p.Lead)*time.Minute, time.Duration(p.Stay)*time.Minute)
	case Hours:
		minute := now.Hour()*60 + now.Minute()
		return (minute-p.Open+dayMinutes)%dayMinutes < p.Length
	case Dates:
		return !now.Before(p.From) && (p.Until.IsZero() || now.Before(p.Until.AddDate(0, 0, 1)))
	default:
		return true
	}
}
