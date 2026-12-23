// Open-sourced by BaoLT

package item

import "testing"

func TestTalentBagSpec(t *testing.T) {
	cases := map[int]StoneSpec{
		4196: {PropType: 1, Color: 1, Level: 1},
		4280: {PropType: 61, Color: 1, Level: 5},
		4281: {PropType: 1, Color: 2, Level: 1},
		4535: {PropType: 61, Color: 4, Level: 5},
		4536: {PropType: 63, Color: 4, Level: 1},
		4551: {PropType: 63, Color: 1, Level: 1},
		4556: {PropType: 62, Color: 4, Level: 1},
		4575: {PropType: 62, Color: 1, Level: 5},
		4628: {Color: 2, Level: 2},
	}
	for id, want := range cases {
		if got, ok := talentBagSpec(id); !ok || got != want {
			t.Errorf("bag %d = %+v, %v, want %+v", id, got, ok, want)
		}
	}
	for _, id := range []int{4195, 4576, 4630} {
		if _, ok := talentBagSpec(id); ok {
			t.Errorf("item %d is not a stone bag", id)
		}
	}
}

func TestPetStoneBagSpec(t *testing.T) {
	cases := map[int]StoneSpec{
		6006: {PropType: 1, Level: 5}, 6018: {PropType: 61, Level: 5}, 6027: {PropType: 54, Level: 5},
		6040: {Level: 1}, 6044: {Level: 5},
	}
	for id, want := range cases {
		if got, ok := petStoneBagSpec(id); !ok || got != want {
			t.Errorf("bag %d = %+v, %v, want %+v", id, got, ok, want)
		}
	}
	for _, id := range []int{6005, 6028, 6039, 6045} {
		if _, ok := petStoneBagSpec(id); ok {
			t.Errorf("item %d is not a fixed stone bag", id)
		}
	}
}
