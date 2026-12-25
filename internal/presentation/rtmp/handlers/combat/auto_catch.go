// A character alone that hunts a pet for a quest by itself meets only that creature, and no more of them than the
// quest still wants. On a map where the creature does not live nothing changes.
package combat

import (
	"context"

	"mcgame-server/internal/gamedata/models"
)

func (h *Handler) onlyWantedCreatures(ctx context.Context, characterID int64, playerCount int, normal, selected []*models.MapCreatureTemplate) []*models.MapCreatureTemplate {
	if h.questService == nil || playerCount != 1 {
		return selected
	}
	wish, ok := h.questService.AutoCatchWish(ctx, characterID)
	if !ok {
		return selected
	}
	for _, creature := range normal {
		if int(creature.Cid) != wish.CreatureID {
			continue
		}
		wanted := make([]*models.MapCreatureTemplate, min(len(selected), wish.Missing))
		for index := range wanted {
			wanted[index] = creature
		}
		return wanted
	}
	return selected
}
