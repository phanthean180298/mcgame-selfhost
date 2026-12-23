// Sublimation keeps its level, chance bonus and element in the item's flag text.
package item

import (
	"testing"

	"mcgame-server/internal/domain/item"
)

func TestTrySublime(t *testing.T) {
	it := &item.Item{Properties: map[string]interface{}{}}
	failed, ok := TrySublime(it, 0)
	if ok || SublimationOf(failed) != (Sublimation{Bonus: sublimeFailBonus}) {
		t.Fatalf("failed try: %v %+v", ok, SublimationOf(failed))
	}
	raised, ok := TrySublime(failed, 100)
	if !ok || SublimationOf(raised) != (Sublimation{Level: 1}) {
		t.Fatalf("good try: %v %+v", ok, SublimationOf(raised))
	}
	if len(it.Properties) != 0 {
		t.Fatal("the original item changed")
	}
}

func TestChangeSublimeElement(t *testing.T) {
	plain := &item.Item{Properties: map[string]interface{}{}}
	raised := &item.Item{Properties: map[string]interface{}{"flag": Sublimation{Level: 3, Element: 2}.Flag()}}
	cases := map[string]struct {
		it      *item.Item
		element int
		want    bool
	}{
		"not sublimated": {plain, 1, false},
		"same element":   {raised, 2, false},
		"none":           {raised, 0, false},
		"outside":        {raised, 7, false},
		"new element":    {raised, 6, true},
	}
	for name, tc := range cases {
		changed, ok := ChangeSublimeElement(tc.it, tc.element)
		if ok != tc.want || (ok && SublimationOf(changed) != (Sublimation{Level: 3, Element: tc.element})) {
			t.Errorf("%s: got %v", name, ok)
		}
	}
}

func TestSublimationOf_IgnoresBadText(t *testing.T) {
	for _, flag := range []interface{}{nil, "", "x", `{"sublimeId":-4,"sublimeElement":9}`} {
		it := &item.Item{Properties: map[string]interface{}{"flag": flag}}
		if got := SublimationOf(it); got.Level != 0 || got.Element != 0 {
			t.Errorf("%v: %+v", flag, got)
		}
	}
}
