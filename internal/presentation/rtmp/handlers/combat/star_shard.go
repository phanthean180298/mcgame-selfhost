// Open-sourced by BaoLT

// The shard a player gets for beating a palace of the star dungeon. The item text says
// the shard comes from that palace; how many is not written anywhere.
package combat

import (
	"context"

	appstarinstance "mcgame-server/internal/application/starinstance"
	combatdomain "mcgame-server/internal/domain/combat"
	domainitem "mcgame-server/internal/domain/item"

	"go.uber.org/zap"
)

const itemTableType = 29

func (h *Handler) grantStarShard(ctx context.Context, characterID int64, sid int) map[string]interface{} {
	if h.itemService == nil {
		return nil
	}
	templateID, count := appstarinstance.ShardForPalace(sid)
	added, err := h.itemService.AddItemWithBindAndColor(ctx, characterID, templateID, domainitem.ItemTypeConsumable, count, true, 0)
	if err != nil {
		h.logger.Warn("star shard not given",
			zap.Int64("character_id", characterID), zap.Int("template_id", templateID), zap.Error(err))
		return nil
	}
	drop := combatdomain.ItemDrop{
		CharacterID: characterID, TemplateID: templateID, Type: itemTableType, Bound: true, StackCount: count,
	}
	if added != nil {
		drop.ItemData = added.ToDTO()
	}
	return drop.ToDTO()
}
