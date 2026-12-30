// The NPC choices that tell the player how many points or medals the character has.
package npc

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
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

type ActivityPoints interface {
	PointsToday(ctx context.Context, characterID int64) (int, error)
}

func (h *Handler) SetActivityPoints(points ActivityPoints) {
	h.activityPoints = points
}

func (h *Handler) activityPointsText(ctx context.Context, characterID int64) (string, error) {
	if h.activityPoints == nil {
		return "", pkgerrors.ErrSystemError
	}
	points, err := h.activityPoints.PointsToday(ctx, characterID)
	if err != nil {
		return "", fmt.Errorf("activity points: %w", err)
	}
	return fmt.Sprintf("Bạn có tổng cộng %d điểm năng nổ", points), nil
}

func (h *Handler) tellActivityPoints(ctx *rtmp.RPCContext, characterID int64) error {
	text, err := h.activityPointsText(ctx.Context, characterID)
	if err != nil {
		return err
	}
	return ctx.Connection.SendCallback("a", text)
}

func (h *Handler) tellOwnPoints(ctx *rtmp.RPCContext, characterID int64, text func(*character.Character) string) error {
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return fmt.Errorf("load character: %w", err)
	}
	return ctx.Connection.SendCallback("a", text(char))
}
