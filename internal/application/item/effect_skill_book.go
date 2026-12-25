// Open-sourced by BaoLT

// Skill books. The caller teaches the skill first and says so with BookLearned; only then is the book
// used up. Any other book has no effect yet, so it is refused and stays in the bag.
package item

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

type skillBookEffectHandler struct{}

func (h *skillBookEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	return int(tpl.Type) == 505
}

func (h *skillBookEffectHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	if uctx == nil || !uctx.BookLearned {
		return nil, pkgerrors.ErrCannotUseItem
	}
	result := NewEffectResult()
	result.Message = fmt.Sprintf("Đã học kỹ năng từ %s.", tpl.Name)
	return result, nil
}
