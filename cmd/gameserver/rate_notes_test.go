// Every table of rates the server publishes explains itself on the admin page: what the number does and an example.
package main

import (
	"strings"
	"testing"

	"mcgame-server/internal/domain/rewardbook"
)

func TestEveryRateTableExplainsItself(t *testing.T) {
	seen := 0
	for _, table := range rewardbook.Tables() {
		if table.Group != rewardbook.GroupRate {
			continue
		}
		seen++
		if strings.Count(table.Note, "\n") < 2 || !strings.Contains(table.Note, "Ví dụ") {
			t.Errorf("%s needs a note with what it does, its unit and an example, has %q", table.Key, table.Note)
		}
	}
	if seen < 24 {
		t.Fatalf("only %d tables of rates", seen)
	}
}
