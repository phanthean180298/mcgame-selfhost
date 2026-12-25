// Open-sourced by BaoLT

// Items used on another item have no effect yet, so their use is refused.
package item

import (
	"context"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

type targetItemHandler struct {
	itemService *Service
}

func (h *targetItemHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	return int(tpl.Type) == 520
}

func (h *targetItemHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	return nil, pkgerrors.ErrCannotUseItem
}
