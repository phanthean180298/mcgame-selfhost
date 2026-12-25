// The first rows of the database hold the same hours as the code.
package eventplan_test

import (
	"os"
	"reflect"
	"regexp"
	"strconv"
	"strings"
	"testing"
	"time"

	"mcgame-server/internal/domain/eventplan"
)

var seedRow = regexp.MustCompile(`\('([a-z_]+)', '[^']*', (?:null|\d+), true, '\{([\d,]*)\}', '\{([\d,]*)\}', (\d+), (\d+), (null|'[\d-]+'), null`)

func numbers(t *testing.T, text string) []int {
	t.Helper()
	list := []int{}
	for _, part := range strings.Split(text, ",") {
		number, err := strconv.Atoi(part)
		if err != nil {
			t.Fatal(err)
		}
		list = append(list, number)
	}
	return list
}

func TestSeed_EqualsTheDefaults(t *testing.T) {
	seed, err := os.ReadFile("../../../supabase/seeds/event_schedule.sql")
	if err != nil {
		t.Fatal(err)
	}
	rows, defaults := seedRow.FindAllStringSubmatch(string(seed), -1), eventplan.Defaults()
	if len(rows) != len(defaults) {
		t.Fatalf("%d rows, %d events", len(rows), len(defaults))
	}
	for _, row := range rows {
		want, known := defaults[row[1]]
		if !known {
			t.Fatalf("%s is unknown", row[1])
		}
		days := map[int]bool{}
		for _, day := range numbers(t, row[2]) {
			days[day] = true
		}
		wantDays := map[int]bool{}
		for _, day := range want.Days {
			wantDays[int(day)] = true
		}
		if !reflect.DeepEqual(days, wantDays) || !reflect.DeepEqual(numbers(t, row[3]), want.Opens) ||
			row[4] != strconv.Itoa(want.Length) || row[5] != strconv.Itoa(max(want.EveryWeeks, 1)) {
			t.Errorf("%s: seed %v, code %+v", row[1], row[2:], want)
		}
		if want.EveryWeeks > 1 && strings.Trim(row[6], "'") != want.FirstDay.Format(time.DateOnly) {
			t.Errorf("%s: first day %s, code %s", row[1], row[6], want.FirstDay)
		}
	}
}
