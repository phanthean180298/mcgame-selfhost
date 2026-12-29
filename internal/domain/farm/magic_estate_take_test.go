package farm

import "testing"

func TestHasMineralToTake(t *testing.T) {
	cases := map[string]struct {
		slots map[int]*MagicEstateSlot
		want  bool
	}{
		"empty manor":        {nil, false},
		"only resting plots": {map[int]*MagicEstateSlot{1: {MineralID: 1, Num: 90, HavestFlag: true}}, false},
		"nothing left":       {map[int]*MagicEstateSlot{1: {MineralID: 1}}, false},
		"a grown mineral":    {map[int]*MagicEstateSlot{1: nil, 2: {MineralID: 1, Num: 90}}, true},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			profile := &MagicEstateProfile{Slots: tc.slots}
			if got := profile.HasMineralToTake(); got != tc.want {
				t.Fatalf("got %v, want %v", got, tc.want)
			}
		})
	}
}
