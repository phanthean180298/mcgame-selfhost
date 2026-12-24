// The NPC choices that tell the player how many points or medals the character has.
package npc

import (
	"fmt"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
)

func spiritPointsText(char *character.Character) string {
	points := char.Spirituality
	if points == "" {
		points = "0"
	}
	return "Điểm thần tu " + points
}

func braveMedalsText(char *character.Character) string {
	return fmt.Sprintf("Bạn có tổng cộng %d huy chương dũng sĩ", char.GroupPvpMedal)
}

func (h *Handler) tellOwnPoints(ctx *rtmp.RPCContext, characterID int64, text func(*character.Character) string) error {
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return fmt.Errorf("load character: %w", err)
	}
	return ctx.Connection.SendCallback("a", text(char))
}
