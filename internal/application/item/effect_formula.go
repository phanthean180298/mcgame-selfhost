// Open-sourced by BaoLT

// Recipe scrolls (type 516): one scroll teaches one mystery treasure recipe. A scroll of
// a recipe that is already known is refused and stays in the bag.
package item

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

type RecipeLearner interface {
	LearnRecipeFromItem(ctx context.Context, charID int64, templateID int) error
}

func (s *Service) SetRecipeLearner(learner RecipeLearner) {
	s.recipeLearner = learner
}

type formulaHandler struct {
	service *Service
}

func (h *formulaHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	return int(tpl.Type) == 516
}

func (h *formulaHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	if h.service == nil || h.service.recipeLearner == nil {
		return nil, pkgerrors.ErrCannotUseItem
	}
	if err := h.service.recipeLearner.LearnRecipeFromItem(ctx, char.ID, int(tpl.ID)); err != nil {
		return nil, err
	}
	result := NewEffectResult()
	result.Message = fmt.Sprintf("Đã học công thức từ %s.", tpl.Name)
	return result, nil
}
