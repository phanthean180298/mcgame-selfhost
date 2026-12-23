// Open-sourced by BaoLT

package dress

import "testing"

func TestRunePlacesOpenInPairsByVesselLevel(t *testing.T) {
	cases := map[int]string{
		4:  "{r:[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],s:{3:1}}",
		10: "{r:[1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0],s:{3:1}}",
		39: "{r:[1,1,1,1,1,1,1,1,1,1,1,1,0,0,0,0],s:{3:1}}",
		50: "{r:[1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],s:{3:1}}",
	}
	for level, want := range cases {
		if got := withRunePlaces("{r:{},s:{3:1}}", level); got != want {
			t.Errorf("level %d = %s, want %s", level, got, want)
		}
	}
}
