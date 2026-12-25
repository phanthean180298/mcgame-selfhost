// Open-sourced by BaoLT

package item

import (
	"context"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

type questItemEffectHandler struct {
	awardHandler *awardEffectHandler
	service      *Service
}

func (h *questItemEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	t := int(tpl.Type)
	return t == 508 || t == 509 || t == 550
}

func (h *questItemEffectHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	if event := (&eventItemEffectHandler{service: h.service}); event.CanHandle(tpl) {
		return event.Apply(ctx, uctx, char, it, tpl)
	}

	if h.awardHandler != nil && h.awardHandler.CanHandle(tpl) {
		return h.awardHandler.Apply(ctx, uctx, char, it, tpl)
	}

	for _, stated := range []ItemEffectHandler{
		&moneyBookEffectHandler{service: h.service}, &titleItemEffectHandler{service: h.service},
		&statedBagEffectHandler{service: h.service}, &statedChoiceEffectHandler{service: h.service},
		&statedPetBagEffectHandler{service: h.service}, &expChestEffectHandler{},
	} {
		if stated.CanHandle(tpl) {
			return stated.Apply(ctx, uctx, char, it, tpl)
		}
	}

	if points := (&pointEffectHandler{service: h.service}); points.CanHandle(tpl) {
		return points.Apply(ctx, uctx, char, it, tpl)
	}

	if runes := (&runeBagEffectHandler{service: h.service}); runes.CanHandle(tpl) {
		return runes.Apply(ctx, uctx, char, it, tpl)
	}

	if fairies := (&fairyBoxEffectHandler{service: h.service}); fairies.CanHandle(tpl) {
		return fairies.Apply(ctx, uctx, char, it, tpl)
	}

	if stones := (&stoneBagEffectHandler{service: h.service}); stones.CanHandle(tpl) {
		return stones.Apply(ctx, uctx, char, it, tpl)
	}

	return nil, pkgerrors.ErrCannotUseItem
}
