// The sign-in payload names the teacher, the last reported level, and the player's own teacher rank and points.
package auth

import (
	"context"
	"strconv"

	"mcgame-server/internal/application/mentor"
	"mcgame-server/internal/domain/character"

	"go.uber.org/zap"
)

type MentorReader interface {
	Get(ctx context.Context, char *character.Character) (mentor.Record, error)
}

func (h *Handler) SetMentors(reader MentorReader) {
	h.mentors = reader
}

func (h *Handler) applyMentor(ctx context.Context, cData map[string]interface{}, char *character.Character) {
	if h.mentors == nil {
		return
	}
	record, err := h.mentors.Get(ctx, char)
	if err != nil {
		h.logger.Warn("mentor record not loaded", zap.Int64("character_id", char.ID), zap.Error(err))
		return
	}
	cData["tl"] = strconv.Itoa(record.Rank)
	cData["tp"] = strconv.FormatInt(record.Points, 10)
	if record.TeacherID <= 0 {
		return
	}
	cData["ti"] = strconv.FormatInt(record.TeacherID, 10)
	cData["tn"] = record.TeacherName
	cData["ll"] = record.LastReport()
}
