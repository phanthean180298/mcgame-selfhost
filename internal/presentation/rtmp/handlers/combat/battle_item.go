// Open-sourced by BaoLT

// Battle item handler bridges the combat domain ItemHandler interface
// with the application item service for in-battle item usage.
package combat

import (
	"context"
	"strconv"

	appchar "mcgame-server/internal/application/character"
	appcombat "mcgame-server/internal/application/combat"
	appitem "mcgame-server/internal/application/item"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata"

	"go.uber.org/zap"
)

type battleItemHandler struct {
	ctx         context.Context
	itemService *appitem.Service
	charService *appchar.Service
	gameData    *gamedata.Manager
	logger      *zap.Logger
}

func newBattleItemHandler(
	ctx context.Context,
	itemService *appitem.Service,
	charService *appchar.Service,
	gameData *gamedata.Manager,
	logger *zap.Logger,
) *battleItemHandler {
	return &battleItemHandler{
		ctx:         ctx,
		itemService: itemService,
		charService: charService,
		gameData:    gameData,
		logger:      logger,
	}
}

func (h *battleItemHandler) PrepareItem(actorID string, itemID int) *combatdomain.ItemUse {
	ownerID := h.resolveOwnerID(actorID)
	if ownerID <= 0 {
		h.logger.Warn("Battle item use: could not resolve owner",
			zap.String("actor_id", actorID),
			zap.Int("item_id", itemID))
		return nil
	}

	it, err := h.itemService.GetItemByID(h.ctx, ownerID, int64(itemID))
	if err != nil || it == nil {
		h.logger.Warn("Battle item use: item not found",
			zap.Int64("owner_id", ownerID),
			zap.Int("item_id", itemID),
			zap.Error(err))
		return nil
	}

	if !it.IsConsumable() {
		h.logger.Debug("Battle item use: item not consumable",
			zap.Int("item_id", itemID),
			zap.Int("template_id", it.TemplateID))
		return nil
	}

	level, allowed := h.ownerLevel(ownerID, it.TemplateID)
	if !allowed {
		return nil
	}
	effect := appcombat.BattleItemEffect(it.TemplateID, level)
	if effect == nil {
		h.logger.Debug("Battle item use: no effect in a battle",
			zap.Int("item_id", itemID),
			zap.Int("template_id", it.TemplateID))
		return nil
	}
	return &combatdomain.ItemUse{Effect: effect, Take: func() bool {
		if err := h.itemService.ConsumeItemByID(h.ctx, ownerID, int64(itemID)); err != nil {
			h.logger.Warn("Battle item use: failed to consume",
				zap.Int("item_id", itemID),
				zap.Error(err))
			return false
		}
		h.logger.Info("Battle item used",
			zap.String("actor_id", actorID),
			zap.Int("item_id", itemID),
			zap.Int("template_id", it.TemplateID))
		return true
	}}
}

func (h *battleItemHandler) ownerLevel(ownerID int64, templateID int) (int, bool) {
	if h.charService == nil {
		return 0, false
	}
	char, err := h.charService.GetByID(h.ctx, ownerID)
	if err != nil || char == nil {
		h.logger.Warn("Battle item use: owner not loaded", zap.Int64("owner_id", ownerID), zap.Error(err))
		return 0, false
	}
	if h.gameData != nil {
		if tpl := h.gameData.GetItem(templateID); tpl != nil && char.Level < int(tpl.ReqLevel) {
			return 0, false
		}
	}
	return char.Level, true
}

func (h *battleItemHandler) resolveOwnerID(actorID string) int64 {
	clean := actorID
	for i := 0; i < len(actorID); i++ {
		if actorID[i] == '_' {
			clean = actorID[:i]
			break
		}
	}
	id, err := strconv.ParseInt(clean, 10, 64)
	if err != nil {
		return 0
	}
	return id
}
