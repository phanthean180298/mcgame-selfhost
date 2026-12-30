// Checks that the NPC answers carry the character's own numbers.
package npc

import (
	"context"
	"errors"
	"testing"

	"mcgame-server/internal/domain/character"
)

func TestOwnPointsTexts(t *testing.T) {
	char := &character.Character{Spirituality: "6000", GroupPvpMedal: 12}
	if got := spiritPointsText(char); got != "Điểm thần tu 6000" {
		t.Fatal(got)
	}
	if got := spiritPointsText(&character.Character{}); got != "Điểm thần tu 0" {
		t.Fatal(got)
	}
	if got := braveMedalsText(char); got != "Bạn có tổng cộng 12 huy chương dũng sĩ" {
		t.Fatal(got)
	}
}

type fixedPoints struct {
	points int
	err    error
}

func (f fixedPoints) PointsToday(context.Context, int64) (int, error) { return f.points, f.err }

func TestActivityPointsText(t *testing.T) {
	h := &Handler{}
	if _, err := h.activityPointsText(context.Background(), 1); err == nil {
		t.Fatal("points without a source must fail")
	}
	h.SetActivityPoints(fixedPoints{points: 135})
	if got, err := h.activityPointsText(context.Background(), 1); err != nil || got != "Bạn có tổng cộng 135 điểm năng nổ" {
		t.Fatal(got, err)
	}
	h.SetActivityPoints(fixedPoints{err: errors.New("closed")})
	if _, err := h.activityPointsText(context.Background(), 1); err == nil {
		t.Fatal("a failed read must not show a number")
	}
}
