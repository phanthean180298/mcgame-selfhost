package item

import "testing"

func TestToolWearsATenthAtATime(t *testing.T) {
	durability := 100
	glove := &Item{Durability: &durability, Properties: map[string]interface{}{"endureLeft": "100"}}

	once := glove.WornBy(1)
	if once.Properties["endureLeft"] != "99.9" || *once.Durability != 100 {
		t.Fatalf("after one use: %v / %d", once.Properties["endureLeft"], *once.Durability)
	}
	if *glove.Durability != 100 || glove.Properties["endureLeft"] != "100" {
		t.Fatal("the original item must stay as it was")
	}

	worn := glove
	for range 1000 {
		if worn.EndureTenths() == 0 {
			t.Fatal("broke before 1000 uses")
		}
		worn = worn.WornBy(1)
	}
	if worn.EndureTenths() != 0 || !worn.IsBroken() {
		t.Fatalf("still has %d tenths after 1000 uses", worn.EndureTenths())
	}
}

func TestEndureFollowsTheColumnAfterARepair(t *testing.T) {
	durability := 100
	repaired := &Item{Durability: &durability, Properties: map[string]interface{}{"endureLeft": "3.4"}}
	if got := repaired.EndureTenths(); got != 1000 {
		t.Fatalf("EndureTenths = %d, want 1000", got)
	}
}
