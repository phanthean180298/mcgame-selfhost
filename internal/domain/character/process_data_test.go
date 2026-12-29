package character

import (
	"maps"
	"reflect"
	"testing"
	"time"
)

func TestHandedOutProcessDataNeverChanges(t *testing.T) {
	past := time.Unix(1000, 0)
	for name, change := range map[string]func(*Character){
		"shape":         func(c *Character) { c.SetPMTransform(9, past, "") },
		"shape is over": func(c *Character) { c.ActivePMTransformResCode(past.Add(time.Hour)) },
		"back":          func(c *Character) { c.ClearShape() },
		"value":         func(c *Character) { c.SetProcessData("a", 2) },
	} {
		t.Run(name, func(t *testing.T) {
			c := &Character{}
			c.SetPMTransform(5, past, "")
			seen, before := c.PMProcessData, maps.Clone(c.PMProcessData)
			change(c)
			if !reflect.DeepEqual(seen, before) {
				t.Fatalf("the map somebody else reads was changed: %v", seen)
			}
		})
	}
}
