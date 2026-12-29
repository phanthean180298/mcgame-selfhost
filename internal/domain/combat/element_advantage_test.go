// Which element beats which, held against the texts of the client (Language.as, GAMEPREDEF_S 249 to 254).
package combat

import "testing"

func TestElementAdvantageFollowsTheClientTexts(t *testing.T) {
	const none = 0
	for _, tc := range []struct {
		name             string
		attacker, target int
		want             float64
	}{
		{"light on dark", elementLight, elementDark, strongElementMulti},
		{"dark on light", elementDark, elementLight, weakElementMulti},
		{"dark on fire", elementDark, elementFire, strongElementMulti},
		{"wind on dark", elementWind, elementDark, weakElementMulti},
		{"light on water", elementLight, elementWater, weakElementMulti},
		{"earth on light", elementEarth, elementLight, strongElementMulti},
		{"wind on earth", elementWind, elementEarth, strongElementMulti},
		{"earth on water", elementEarth, elementWater, strongElementMulti},
		{"water on fire", elementWater, elementFire, strongElementMulti},
		{"fire on wind", elementFire, elementWind, strongElementMulti},
		{"wind on fire", elementWind, elementFire, weakElementMulti},
		{"wind on water", elementWind, elementWater, 1},
		{"fire on fire", elementFire, elementFire, 1},
		{"none on light", none, elementLight, 1},
		{"light on none", elementLight, none, 1},
	} {
		if got := getElementModifier(tc.attacker, tc.target); got != tc.want {
			t.Errorf("%s: %v, want %v", tc.name, got, tc.want)
		}
	}
}
