// Open-sourced by BaoLT

// Food raises stats for a while in the original. That effect is not written yet, so its use is refused
// and the food stays in the bag.
package item

import (
	"context"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

type foodEffectHandler struct{}

func (h *foodEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	return int(tpl.Type) == 502
}

func (h *foodEffectHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	return nil, pkgerrors.ErrCannotUseItem
}
