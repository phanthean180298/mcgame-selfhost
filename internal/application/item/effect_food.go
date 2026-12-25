// Open-sourced by BaoLT

// Food raises stats for a while. Food whose original text or numbers are missing has no rule, so its use
// is refused and it stays in the bag.
package item

import (
	"context"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

type foodEffectHandler struct {
	service *Service
}

func (h *foodEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	return int(tpl.Type) == 502
}

func (h *foodEffectHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	if food, ok := petFoods[int(tpl.ID)]; ok {
		return h.service.feedPet(ctx, char, it, food)
	}
	rule, ok := foodRule(int(tpl.ID))
	if !ok {
		return nil, pkgerrors.ErrCannotUseItem
	}
	return h.service.startLongBuff(ctx, char.ID, "food", rule)
}
