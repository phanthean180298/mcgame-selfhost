// Open-sourced by BaoLT

package pk

import "testing"

func TestSafeAreaAndDistance(t *testing.T) {
	area := "400,25-1290,490"
	if !insideSafeArea(area, 400, 490) || insideSafeArea(area, 399, 100) || insideSafeArea("0", 0, 0) || insideSafeArea("", 0, 0) {
		t.Fatal("safe area read wrongly")
	}
	if !nearEnough(0, 0, 600, 800) || nearEnough(0, 0, 601, 800) {
		t.Fatal("distance read wrongly")
	}
}
