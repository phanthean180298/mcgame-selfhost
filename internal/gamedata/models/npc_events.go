// Hours of the characters whose `at` field names an event of the activity table: the fields before the name allow the
// whole day, and the event itself sets when they stand on the map. The arena guard comes with the sign-up, ten minutes
// before the start.
package models

import (
	"strings"
	"time"
)

type eventWindow struct {
	days     []time.Weekday
	from, to int
}

const npcEventField = 4

var npcEvents = map[string]eventWindow{
	"MushroomFruit":  {[]time.Weekday{time.Sunday, time.Tuesday, time.Thursday, time.Saturday}, 15 * 60, 15*60 + 30},
	"dongxuanfight1": {[]time.Weekday{time.Sunday}, 18*60 + 50, 20 * 60},
}

func (w eventWindow) contains(now time.Time) bool {
	now = now.In(GameTimezone)
	minute := now.Hour()*60 + now.Minute()
	for _, day := range w.days {
		if now.Weekday() == day {
			return minute >= w.from && minute < w.to
		}
	}
	return false
}

func (t *NpcTemplate) EventName() string {
	parts := strings.Split(t.At, "|")
	if len(parts) <= npcEventField {
		return ""
	}
	name := parts[npcEventField]
	if _, known := npcEvents[name]; !known {
		return ""
	}
	return name
}
