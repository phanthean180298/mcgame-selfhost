// Experience chests: the amount in their original text goes to the character at once, with the levels it brings.
package item

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

const million = 1000000

var expChests = map[int]int64{
	5958: 1 * million, 5959: 2 * million, 5960: 5 * million,
	5961: 10 * million, 5962: 20 * million, 5963: 50 * million,
}

type expChestEffectHandler struct{}

func (h *expChestEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	return tpl != nil && expChests[int(tpl.ID)] > 0
}

func (h *expChestEffectHandler) Apply(_ context.Context, _ *UseContext, char *character.Character, _ *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	amount := expChests[int(tpl.ID)]
	result := NewEffectResult()
	result.LeveledUp = char.GainExperience(amount)
	result.ExpGained = amount
	result.Message = fmt.Sprintf("Nhận được %d kinh nghiệm.", amount)
	return result, nil
}
