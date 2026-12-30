// The people of the events come and go with their event, and the first rows of the database equal the code.
package npcplan_test

import (
	"os"
	"reflect"
	"regexp"
	"strconv"
	"testing"
	"time"

	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/domain/npcplan"
)

func at(day, hour, minute int) time.Time {
	return time.Date(2026, 12, day, hour, minute, 0, 0, eventplan.Zone)
}

func TestEventPeople_StandOnlyNearTheirEvent(t *testing.T) {
	for _, tc := range []struct {
		npc  int
		now  time.Time
		want bool
	}{
		{938, at(28, 13, 59), false}, {938, at(28, 14, 0), true}, {938, at(28, 14, 59), true}, {938, at(28, 15, 0), false}, {938, at(29, 14, 30), false},
		{1776, at(29, 12, 30), true}, {1776, at(29, 14, 0), false},
		{1799, at(27, 18, 20), true}, {1799, at(27, 20, 0), false},
		{2071, at(20, 13, 29), false}, {2071, at(20, 13, 30), true}, {2071, at(20, 23, 59), true}, {2071, at(21, 0, 0), false}, {2071, at(27, 14, 10), false},
		{2525, at(26, 18, 29), false}, {2525, at(26, 22, 0), true},
		{61, at(27, 20, 29), false}, {61, at(27, 20, 30), true}, {61, at(27, 21, 59), true}, {61, at(27, 22, 0), false}, {928, at(27, 19, 0), false}, {1124, at(27, 19, 0), false}, {1727, at(27, 19, 0), false}, {1572, at(27, 14, 30), false},
		{62, at(27, 12, 0), false}, {87, at(27, 12, 0), false},
	} {
		if npcplan.Hidden(tc.npc, tc.now) == tc.want {
			t.Errorf("npc %d at %s: want shown %v", tc.npc, tc.now, tc.want)
		}
	}
}

func TestTraders_OneAtEveryHour(t *testing.T) {
	want := map[int]int{7: 46, 8: 41, 9: 41, 10: 42, 13: 42, 14: 43, 18: 44, 21: 44, 22: 45, 23: 45, 0: 46}
	for hour := range 24 {
		shown := []int{}
		for id := 41; id <= 46; id++ {
			if !npcplan.Hidden(id, at(30, hour, 30)) {
				shown = append(shown, id)
			}
		}
		if len(shown) != 1 || (want[hour] != 0 && shown[0] != want[hour]) {
			t.Errorf("%d h: %v", hour, shown)
		}
	}
}

func TestStoppedEvent_ItsPeopleStayAway(t *testing.T) {
	t.Cleanup(eventplan.Reset)
	plan := eventplan.Of(eventplan.DemonHall)
	plan.StoppedAt = at(28, 0, 0)
	eventplan.Set(map[string]eventplan.Plan{eventplan.DemonHall: plan})
	if !npcplan.Hidden(1776, at(29, 13, 10)) || !npcplan.Hidden(1776, at(29, 12, 40)) {
		t.Fatal("the messenger stands there without the event")
	}
}

func TestSavedRows_ReplaceTheCode(t *testing.T) {
	t.Cleanup(npcplan.Reset)
	npcplan.Set(map[int]npcplan.Plan{
		61: {Mode: npcplan.Always}, 938: {Mode: npcplan.Data}, 924: {Mode: npcplan.Dates, From: at(24, 0, 0), Until: at(26, 0, 0)},
		41: {Mode: npcplan.Hours, Open: 23 * 60, Length: 120},
	})
	for _, tc := range []struct {
		npc    int
		now    time.Time
		hidden bool
	}{
		{61, at(1, 3, 0), false}, {938, at(1, 3, 0), false}, {924, at(23, 23, 59), true}, {924, at(24, 0, 0), false}, {924, at(26, 23, 59), false},
		{924, at(27, 0, 0), true}, {41, at(1, 0, 59), false}, {41, at(1, 1, 0), true}, {727, at(27, 19, 0), false}, {1727, at(27, 19, 0), true},
	} {
		if got := npcplan.Hidden(tc.npc, tc.now); got != tc.hidden {
			t.Errorf("npc %d at %s: hidden %v", tc.npc, tc.now, got)
		}
	}
}

var seedRow = regexp.MustCompile(`\((\d+), '([a-z]+)', (?:null|'([a-z_]+)'), (\d+), (\d+), (\d+), (\d+), (true|false), '`)

func TestSeed_EqualsTheCode(t *testing.T) {
	seed, err := os.ReadFile("../../../supabase/seeds/npc_schedule.sql")
	if err != nil {
		t.Fatal(err)
	}
	rows, defaults := seedRow.FindAllStringSubmatch(string(seed), -1), npcplan.Defaults()
	if len(rows) != len(defaults) {
		t.Fatalf("%d rows, %d in the code", len(rows), len(defaults))
	}
	number := func(text string) int { value, _ := strconv.Atoi(text); return value }
	for _, row := range rows {
		got := npcplan.Plan{Mode: npcplan.Mode(row[2]), Event: row[3], Lead: number(row[4]), Stay: number(row[5]),
			Open: number(row[6]), Length: number(row[7]), Random: row[8] == "true"}
		if want := defaults[number(row[1])]; !reflect.DeepEqual(got, want) {
			t.Errorf("npc %s: seed %+v, code %+v", row[1], got, want)
		}
	}
}

func TestWeek_FollowsTheDaysOfItsSlots(t *testing.T) {
	t.Cleanup(npcplan.Reset)
	npcplan.Set(map[int]npcplan.Plan{62: {Mode: npcplan.Week, Slots: []npcplan.Slot{
		{Days: []int{1, 3}, Open: 19 * 60, Length: 240}, {Days: []int{6}, Open: 23 * 60, Length: 120},
	}}, 63: {Mode: npcplan.Week}})
	for _, tc := range []struct {
		now  time.Time
		want bool
	}{
		{at(28, 18, 59), false}, {at(28, 19, 0), true}, {at(28, 22, 59), true}, {at(28, 23, 0), false}, {at(29, 20, 0), false}, {at(30, 20, 0), true},
		{at(26, 23, 30), true}, {at(27, 0, 59), true}, {at(27, 1, 0), false}, {at(27, 23, 30), false}, {at(26, 0, 30), false},
	} {
		if npcplan.Open(62, tc.now) != tc.want || npcplan.Hidden(62, tc.now) == tc.want {
			t.Errorf("%s: want %v", tc.now, tc.want)
		}
		if npcplan.Open(63, tc.now) {
			t.Error("a week without hours is open")
		}
	}
}
