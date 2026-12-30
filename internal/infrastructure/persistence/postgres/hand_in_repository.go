// One thing from the bag handed in for silver, counted per day. player.hand_in_for_silver moves everything at once.
package postgres

import (
	"context"
	"fmt"

	"mcgame-server/internal/application/quest"
	"mcgame-server/internal/domain/grant"
)

type HandInRepository struct {
	db *Database
}

func NewHandInRepository(db *Database) *HandInRepository {
	return &HandInRepository{db: db}
}

func (r *HandInRepository) HandInForSilver(ctx context.Context, h quest.HandIn) error {
	var status string
	err := r.db.writeRow(ctx, &status, "select player.hand_in_for_silver($1, $2, $3, $4, $5, $6::date, $7, $8)",
		h.CharacterID, h.QuestID, h.ItemID, h.TemplateID, h.Money, h.Day.Format(dayLayout), h.Kind, h.Most)
	switch {
	case err != nil:
		return fmt.Errorf("hand in for silver: %w", err)
	case status == "limit":
		return quest.ErrHandInLimit
	case status == "no_item":
		return grant.ErrItemChanged
	case status != "done":
		return fmt.Errorf("unknown answer %q", status)
	}
	return nil
}
