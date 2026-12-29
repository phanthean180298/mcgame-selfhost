// Shape cards: the figure changes for everybody on the map and is stored with the character, so it is still there on
// the next map and after the next login. Showing it, its icon among the buffs and its end are in handlers/buff/shape.go.
// A new card replaces the shape that is left.
package item

import (
	"math/rand"
	"time"

	appitem "mcgame-server/internal/application/item"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	noteOwnShape   = "Bạn đang ở hình dáng ban đầu."
	noteCardIsOver = "Thẻ này đã hết hạn dùng."
)

func (h *Handler) useShapeCard(ctx *rtmp.RPCContext, char *domainchar.Character, card *domainitem.Item) (interface{}, bool) {
	shape, isShape := appitem.ShapeCardOf(card.TemplateID)
	isRestore := card.TemplateID == appitem.ShapeRestoreCard
	if card.IsEquipment() || (!isShape && !isRestore) {
		return nil, false
	}
	now := time.Now()
	if note := h.shapeRefusal(ctx, char, card, isRestore, now); note != "" {
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", note)
		return nil, true
	}
	if isRestore {
		char.ClearShape()
	} else {
		figure, ok := shape.Figure(char.Gender, h.allCreatures(), rand.Intn)
		if !ok {
			_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", noteNotUsableYet)
			return nil, true
		}
		char.SetPMTransform(figure, now.Add(shape.Length), h.shapeReason(card.TemplateID))
	}
	if err := h.takeShapeCard(ctx, char.ID, card); err != nil {
		return rtmp.ErrorToResponse(err), true
	}
	if err := h.charService.Update(ctx.Context, char); err != nil {
		h.logger.Error("Shape not saved", zap.Int64("character_id", char.ID), zap.Int("template_id", card.TemplateID), zap.Error(err))
		return rtmp.ErrorToResponse(err), true
	}
	h.shapes.Show(ctx.Context, ctx.Connection, char)
	return map[string]interface{}{"success": true, "itemId": card.ID, "effects": []interface{}{}}, true
}

func (h *Handler) shapeReason(templateID int) string {
	if tpl := h.gameData.GetItem(templateID); tpl != nil && tpl.Name != "" {
		return "dùng " + tpl.Name
	}
	return ""
}

func (h *Handler) shapeRefusal(ctx *rtmp.RPCContext, char *domainchar.Character, card *domainitem.Item, isRestore bool, now time.Time) string {
	if tpl := h.gameData.GetItem(card.TemplateID); tpl == nil || char.Level < int(tpl.ReqLevel) {
		return noteLevelTooLow
	}
	if ctx.Connection.IsInBattle() {
		return noteNotInBattle
	}
	if card.IsTimeOver(now) {
		return noteCardIsOver
	}
	if _, changed := char.ActivePMTransformResCode(now); isRestore && !changed {
		return noteOwnShape
	}
	return ""
}

func (h *Handler) takeShapeCard(ctx *rtmp.RPCContext, characterID int64, card *domainitem.Item) error {
	if card.IsTimed() {
		return nil
	}
	sid := card.CalculateSID()
	left, deleted, err := h.itemService.ConsumeItemStack(ctx.Context, characterID, card.ID, 1)
	if err != nil {
		return err
	}
	if deleted || left == nil {
		_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(card.ID), float64(sid))
		return nil
	}
	_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(left))
	return nil
}

func (h *Handler) allCreatures() []*models.CreatureTemplate {
	if h.gameData == nil {
		return nil
	}
	return h.gameData.GetAllCreatures()
}
