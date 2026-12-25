// Checks the hours of the evil spirits and that they come back after a win.
package outbreak

import "testing"

func TestSpirits(t *testing.T) {
	if !SpiritsAt(at(26, 19, 30)) || SpiritsAt(at(26, 20, 0)) || SpiritsAt(at(25, 19, 30)) {
		t.Fatal("Saturday 19:00-20:00 only")
	}
	now, watch := at(26, 19, 0), &stage{}
	raid := testRaid(&now)
	raid.plan = NewSpirits(nil).plan
	spots := raid.spots(0)
	raid.spots = func(int) [][2]int { return append(spots, [2]int{98, 98}, [2]int{99, 99}, [2]int{97, 97}) }
	raid.tick(false, watch)
	standing := raid.On(SpiritMap)
	if len(standing) != spiritCount {
		t.Fatal(len(standing))
	}
	if _, err := raid.Claim(SpiritMap, standing[0].ID, SpiritLevel); err != nil {
		t.Fatal(err)
	}
	if gone, chief := raid.Settle(standing[0].ID, true); !gone || chief != nil {
		t.Fatal("no chief here")
	}
	now = at(26, 19, 2)
	raid.tick(true, watch)
	if len(raid.On(SpiritMap)) != spiritCount {
		t.Fatal("a beaten spirit is replaced")
	}
}
