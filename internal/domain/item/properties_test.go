package item

import "testing"

func TestHandedOutPropertiesNeverChange(t *testing.T) {
	it := &Item{Properties: map[string]interface{}{"t1": 1}}
	seen := it.Properties
	it.SetProperty("t1", 5)
	it.EditProperties(func(properties map[string]interface{}) { delete(properties, "t1"); properties["t2"] = 3 })
	if len(seen) != 1 || seen["t1"] != 1 {
		t.Fatalf("the map somebody else reads was changed: %v", seen)
	}
	if len(it.Properties) != 1 || it.Properties["t2"] != 3 {
		t.Fatalf("the change is not in the item: %v", it.Properties)
	}
}
