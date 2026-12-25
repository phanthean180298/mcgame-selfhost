// Open-sourced by BaoLT

// Potions heal the amount of their original text. Any other medicine is refused and stays in the bag.
package item

import (
	"context"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

type potionEffectHandler struct{}

func (h *potionEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	if int(tpl.UseType) == 3 {
		return true
	}
	_, _, ok := GetPotionHealAmount(int(tpl.ID))
	return ok
}

func (h *potionEffectHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	result := NewEffectResult()

	maxHP, maxMP := char.MaxHP, char.MaxMP
	if uctx != nil {
		maxHP, maxMP = max(maxHP, uctx.EffectiveMaxHP), max(maxMP, uctx.EffectiveMaxMP)
	}
	hpAmount, mpAmount := amountsOutside(int(tpl.ID), maxHP, maxMP)
	if hpAmount == 0 && mpAmount == 0 {
		return nil, pkgerrors.ErrCannotUseItem
	}

	if hpAmount > 0 {
		missing := maxHP - char.CurrentHP
		if hpAmount > missing {
			hpAmount = missing
		}
		if hpAmount > 0 {
			char.CurrentHP += hpAmount
			result.HPHealed = hpAmount
		}
	}

	if mpAmount > 0 {
		missing := maxMP - char.CurrentMP
		if mpAmount > missing {
			mpAmount = missing
		}
		if mpAmount > 0 {
			char.CurrentMP += mpAmount
			result.MPRestored = mpAmount
		}
	}

	return result, nil
}
