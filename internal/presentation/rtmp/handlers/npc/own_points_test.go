// Checks that the NPC answers carry the character's own numbers.
package npc

import (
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
