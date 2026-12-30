// The first rows of the database and the migrations give every divine dragon counter 25 or more. Đinh Long and Thần Long Viễn
// Cổ, in both forms, have it from the table of hidden pet stats in the reference folder of the owner (number 10, approved on
// 29 December 2026). The others were raised to the same value because the owner asked for it on 30 December 2026.
package pet

import (
	"os"
	"regexp"
	"strconv"
	"testing"
)

const dragonCounter = 25

var dragonMigrations = map[string][]string{
	"20261229155144_dragon_counter.sql":        {"486", "487", "1414", "1415"},
	"20261230063000_divine_dragon_counter.sql": {"9", "902", "921", "2277", "2278"},
}

func TestDivineDragonsCounter(t *testing.T) {
	seed, err := os.ReadFile("../../../supabase/seeds/data_tbl_creature.sql")
	if err != nil {
		t.Fatal(err)
	}
	for file, ids := range dragonMigrations {
		migration, err := os.ReadFile("../../../supabase/migrations/" + file)
		if err != nil {
			t.Fatal(err)
		}
		for _, id := range ids {
			row := regexp.MustCompile(`(?m)^\t\(` + id + `, .*?'([^']*[Ll]ong[^']*)', \d+, (\d+),`).FindStringSubmatch(string(seed))
			if row == nil {
				t.Errorf("no dragon row %s", id)
				continue
			}
			if counter, _ := strconv.Atoi(row[2]); counter < dragonCounter {
				t.Errorf("%s (%s): counter %d", row[1], id, counter)
			}
			if !regexp.MustCompile(`[( ]` + id + `[,)]`).Match(migration) {
				t.Errorf("%s (%s) is not in %s", row[1], id, file)
			}
		}
	}
}
