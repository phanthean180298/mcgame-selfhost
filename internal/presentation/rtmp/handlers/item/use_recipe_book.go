// Cooking and medicine recipe books. The recipe is learned first, then one book is spent; when the
// book cannot be spent the recipe is taken back. Mystery treasure scrolls share the item type but
// have their own learner in the item service.
package item

import (
	"errors"
	"strconv"

	appmystre "mcgame-server/internal/application/mysterytreasure"
	appskill "mcgame-server/internal/application/skill"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const recipeBookItemType = 516

func (h *Handler) useRecipeBook(ctx *rtmp.RPCContext, characterID int64, book *domainitem.Item) (interface{}, bool) {
	if h.gameData == nil || book.IsEquipment() {
		return nil, false
	}
	tpl := h.gameData.GetItem(book.TemplateID)
	if tpl == nil || int(tpl.Type) != recipeBookItemType || appmystre.IsRecipeScroll(int(tpl.ID)) {
		return nil, false
	}
	if h.skillService == nil {
		return rtmp.ErrorToResponse(pkgerrors.ErrSystemError), true
	}

	learned, recipe, err := h.skillService.LearnRecipeSkillByBook(ctx.Context, characterID, int(tpl.ID), tpl.Name)
	switch {
	case pkgerrors.Is(err, pkgerrors.ErrAlreadyExists):
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", "Bạn đã học công thức này.")
		return map[string]interface{}{"success": true, "itemId": book.ID, "effects": []interface{}{}}, true
	case errors.Is(err, appskill.ErrLifeSkillRecipeLevelNotEnough):
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", "Cấp kỹ năng sống không đủ.")
		return nil, true
	case err != nil:
		return rtmp.ErrorToResponse(err), true
	}

	oldSID := book.CalculateSID()
	left, deleted, err := h.itemService.ConsumeItemStack(ctx.Context, characterID, book.ID, 1)
	if err != nil {
		if undoErr := h.skillService.DeleteSkill(ctx.Context, learned.ID); undoErr != nil {
			h.logger.Error("Recipe book: failed to take the recipe back",
				zap.Int64("character_id", characterID),
				zap.Int64("skill_entry_id", learned.ID),
				zap.Error(undoErr))
		}
		return rtmp.ErrorToResponse(err), true
	}

	if deleted || left == nil {
		_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(book.ID), float64(oldSID))
	} else {
		_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(left))
	}
	_ = ctx.Connection.SendCallback("onUpdateLearnedSkill", strconv.Itoa(int(recipe.ID)))
	_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", "Đã học công thức.")
	return map[string]interface{}{"success": true, "itemId": book.ID, "effects": []interface{}{}}, true
}
