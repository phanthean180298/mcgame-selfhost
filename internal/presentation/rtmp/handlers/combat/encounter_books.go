// What the encounter books of the player do to the check for a random battle.
package combat

import (
	"context"

	appbuff "mcgame-server/internal/application/buff"
)

const fullEncounterEnemies = 5

type EncounterBooks interface {
	EncounterRules(ctx context.Context, characterID int64) appbuff.EncounterRules
}

func (h *Handler) SetEncounterBooks(books EncounterBooks) { h.encounterBooks = books }

func (h *Handler) encounterRules(ctx context.Context, characterID int64) appbuff.EncounterRules {
	if h.encounterBooks == nil {
		return appbuff.EncounterRules{}
	}
	return h.encounterBooks.EncounterRules(ctx, characterID)
}

func rateWithBooks(rate float64, rules appbuff.EncounterRules) float64 {
	switch {
	case rate <= 0 || rules.None:
		return 0
	case rules.Sure:
		return 1
	}
	return rate
}
