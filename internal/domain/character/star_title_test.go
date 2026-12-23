package character

import "testing"

func TestStarTitleText(t *testing.T) {
	if got, ok := StarTitleText(2, 3, 12); !ok || got != "Cung Song Ngư cực Thần bí" {
		t.Fatalf("StarTitleText = %q, %v", got, ok)
	}
	for _, parts := range [][3]int64{{0, 1, 1}, {13, 1, 1}, {1, 4, 1}, {1, 1, 13}, {-1, 1, 1}} {
		if _, ok := StarTitleText(parts[0], parts[1], parts[2]); ok {
			t.Fatalf("parts %v accepted", parts)
		}
	}
}

func TestStarTitleKeepsOtherProcessData(t *testing.T) {
	c := &Character{PMProcessData: map[string]interface{}{"dye": float64(60)}}
	c.SetStarTitle("x")
	if c.StarTitle() != "x" || c.Dye() != 60 || c.ActiveTitleText(StarTitleID) != "x" || c.ActiveTitleText(1) != "" {
		t.Fatalf("process data = %v", c.PMProcessData)
	}
}
