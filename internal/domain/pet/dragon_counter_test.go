// The first rows of the database and the migration give the two dragons, in both forms, counter 25: the table of hidden pet
// stats in the reference folder of the owner, number 10, approved by the owner on 29 December 2026.
package pet

import (
	"os"
	"regexp"
	"strings"
	"testing"
)

const dragonCounter = "25"

var dragonRow = regexp.MustCompile(`(?m)^\t\((486|487|1414|1415), .*?'((?:Đinh Long|Thần Long Viễn Cổ)[^']*)', \d+, (\d+),`)

func TestDragonsCounterAsTheReferenceTable(t *testing.T) {
	seed, err := os.ReadFile("../../../supabase/seeds/data_tbl_creature.sql")
	if err != nil {
		t.Fatal(err)
	}
	rows := dragonRow.FindAllStringSubmatch(string(seed), -1)
	if len(rows) != 4 {
		t.Fatalf("%d dragon rows, want 4", len(rows))
	}
	migration, err := os.ReadFile("../../../supabase/migrations/20261229155144_dragon_counter.sql")
	if err != nil {
		t.Fatal(err)
	}
	for _, row := range rows {
		if row[3] != dragonCounter {
			t.Errorf("%s (%s): counter %s", row[2], row[1], row[3])
		}
		if !strings.Contains(string(migration), row[1]) {
			t.Errorf("%s (%s) is not in the migration", row[2], row[1])
		}
	}
}
