// Cross-server icons stay hidden whatever the activity table says; other icons follow the table.
package activity

import (
	"testing"

	domainactivity "mcgame-server/internal/domain/activity"
)

func TestHideCrossServer(t *testing.T) {
	for id, want := range map[int]bool{31: false, 32: false, 34: false, 77: false, 35: true, 76: true} {
		config := &domainactivity.ActivityConfig{ID: id, Enable: true, Flag: 1}
		entry := buildStartedActEntries((&StartedActivityService{}).inHours([]*domainactivity.ActivityConfig{config}))[0]
		if got := entry.(map[string]interface{})["flag"]; got != want {
			t.Errorf("activity %d at login: flag = %v, want %v", id, got, want)
		}
		change, _ := hideCrossServer(config).ChangeViewEntry()
		if got := change["flag"] == 1; got != want {
			t.Errorf("activity %d from the dashboard: shown = %v, want %v", id, got, want)
		}
		if !config.Enable {
			t.Errorf("activity %d: the table row was changed", id)
		}
	}
}
