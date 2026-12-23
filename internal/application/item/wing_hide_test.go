// Open-sourced by BaoLT

// The hide wings tick is read from every shape the settings are stored in.
package item

import (
	"testing"

	domainchar "mcgame-server/internal/domain/character"
)

func TestWingHiddenFromCharacter(t *testing.T) {
	for value, want := range map[interface{}]bool{true: true, false: false, 1: true, 0: false, float64(1): true, float64(0): false, "x": false} {
		char := &domainchar.Character{PMProcessData: map[string]interface{}{"interfaceData": map[string]interface{}{"wingHide": value}}}
		if got := WingHiddenFromCharacter(char); got != want {
			t.Fatalf("%v (%T): %v", value, value, got)
		}
	}
	if WingHiddenFromCharacter(nil) || WingHiddenFromCharacter(&domainchar.Character{}) {
		t.Fatal("hidden without a setting")
	}
}
