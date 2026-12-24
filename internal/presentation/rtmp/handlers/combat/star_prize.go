// Open-sourced by BaoLT

// The prizes of a palace won by hand, and what the same win pays when the palace runs on its own.
package combat

import (
	"context"
	"fmt"

	appstarinstance "mcgame-server/internal/application/starinstance"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
)

func (h *Handler) giveStarPrizes(ctx *rtmp.RPCContext, characterID int64, sid, level int) []map[string]interface{} {
	given, _ := h.starInstanceService.GivePrizes(ctx.Context, characterID, sid, level, 1)
	rtmputils.SendPalacePrizeNotes(ctx.Connection, given)
	drops := make([]map[string]interface{}, 0, len(given))
	for _, prize := range given {
		if prize.Item == nil {
			continue
		}
		drop := combatdomain.ItemDrop{
			CharacterID: characterID, TemplateID: prize.ID, Type: appstarinstance.ItemTable,
			Bound: prize.Bound, StackCount: prize.Count, ItemData: prize.Item.ToDTO(),
		}
		drops = append(drops, drop.ToDTO())
	}
	return drops
}

func (h *Handler) PalaceWinPay(ctx context.Context, characterID int64, sid, level int) (exp, money int64, err error) {
	char, err := h.charService.GetByID(ctx, characterID)
	if err != nil {
		return 0, 0, fmt.Errorf("load character: %w", err)
	}
	enemies, err := h.palaceEnemies(ctx, characterID, sid, level)
	if err != nil {
		return 0, 0, fmt.Errorf("find palace monsters: %w", err)
	}
	exp, money = h.combatService.VictoryPay(char.Level, enemies)
	return exp, money, nil
}
