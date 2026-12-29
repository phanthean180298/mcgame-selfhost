// What the encounter books of the player do to the check for a random battle. The book of full
// monsters fills the side up to basic_max_num of the map, which is 10 on every map with monsters.
package combat

import (
	"context"

	appbuff "mcgame-server/internal/application/buff"
	"mcgame-server/internal/gamedata/models"
)

const battleSidePlaces = 10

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

func fullEncounterEnemies(place *models.MapTemplate) int {
	if place == nil || place.BasicMaxNum <= 0 {
		return battleSidePlaces
	}
	return min(int(place.BasicMaxNum), battleSidePlaces)
}
