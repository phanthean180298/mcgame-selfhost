// Open-sourced by BaoLT

// The materials of the pet equipment panel (types 512 and 513) do nothing when used from the bag:
// they are only spent by the panel itself, so using one is refused and the item is kept.
package item

import (
	"context"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	itemTypePetEquipLevel = 512
	itemTypePetEquipColor = 513
)

type petEquipMaterialHandler struct{}

func (h *petEquipMaterialHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	itemType := int(tpl.Type)
	return itemType == itemTypePetEquipLevel || itemType == itemTypePetEquipColor
}

func (h *petEquipMaterialHandler) Apply(context.Context, *UseContext, *character.Character, *domainitem.Item, *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	return nil, pkgerrors.ErrCannotUseItem
}
