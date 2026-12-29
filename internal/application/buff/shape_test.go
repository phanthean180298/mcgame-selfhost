package buff

import (
	"testing"
	"time"

	domainchar "mcgame-server/internal/domain/character"
)

func TestShapeIsAnIconWhileItLasts(t *testing.T) {
	now := time.Date(2026, 12, 29, 10, 0, 0, 0, time.UTC)
	char := &domainchar.Character{}
	stored := map[string]interface{}{"3": "food"}
	if got := WithShape(stored, char, now); len(got) != 1 {
		t.Fatalf("own figure has an icon: %v", got)
	}
	char.SetPMTransform(7, now.Add(time.Hour), "dùng Thẻ Bí Đỏ")
	got := WithShape(stored, char, now)
	shape, ok := got["2000000000"].(map[string]interface{})
	if !ok || len(got) != 2 || len(stored) != 1 {
		t.Fatalf("icons %v, stored %v", got, stored)
	}
	if shape["desc"] != "Do dùng Thẻ Bí Đỏ." || shape["timeLeft"] != 3600 || shape["ineffectiveTime"] != now.Add(time.Hour).UnixMilli() {
		t.Fatalf("shape %v", shape)
	}
	if ShapePayload(char, now.Add(2*time.Hour)) != nil {
		t.Fatal("an icon after the end")
	}
}
