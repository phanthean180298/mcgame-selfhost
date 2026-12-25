// Bags whose original text names the things to choose from, one of them for each bag, and bags that hold
// one pet of a stated quality. The quality is ten times the number in the text. The original says a pet bag
// may also hold something more but gives no odds, so it is not given until a source for the odds is found: 4190 may hold the wings 4191.
package item

import (
	"context"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	gearTableType = 19
)

var statedItemChoices = map[int][]int{
	3621: {2877, 2878, 2876, 2879, 2701},
	3755: {3467, 3468, 3469, 3466, 2709},
	3836: {3691, 3377},
	3837: {3724, 3690, 3761, 3354, 2965, 1460, 4872},
	4787: {4770, 4772, 4773, 4774, 4767, 4768},
	5282: {2584, 2583, 2582, 2576, 2577, 2574},
	6575: {5289, 6284},
}

var statedGearChoices = map[int][]int{3961: {1847, 1846}}

type statedPet struct{ creature, quality int }

var statedPets = map[int]statedPet{
	4190: {1672, 15},
	3254: {1088, 15}, 3731: {824, 25}, 3732: {1120, 25}, 3733: {1000, 25}, 3735: {1122, 25},
	4605: {1671, 25}, 4840: {728, 15}, 6297: {2246, 15}, 7036: {2292, 15},
}

type statedChoiceEffectHandler struct {
	service *Service
}

func (h *statedChoiceEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	if tpl == nil {
		return false
	}
	id := int(tpl.ID)
	return len(statedItemChoices[id]) > 0 || len(statedGearChoices[id]) > 0 || statedPets[id].creature > 0
}

func (h *statedChoiceEffectHandler) Apply(ctx context.Context, _ *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	id := int(tpl.ID)
	result := NewEffectResult()
	if pet, ok := statedPets[id]; ok {
		if h.service == nil || h.service.petService == nil {
			return nil, pkgerrors.ErrCannotUseItem
		}
		return h.givePet(ctx, char.ID, pet)
	}
	result.ConsumeItem = false
	result.GiftBox = &GiftBoxData{GetNum: 1}
	for _, choice := range statedItemChoices[id] {
		result.GiftBox.Choices = append(result.GiftBox.Choices, &GiftBoxChoice{TableType: itemTableType, ID: choice, StackNum: 1})
	}
	for _, choice := range statedGearChoices[id] {
		result.GiftBox.Choices = append(result.GiftBox.Choices, &GiftBoxChoice{TableType: gearTableType, ID: choice, StackNum: 1})
	}
	return result, nil
}

func (h *statedChoiceEffectHandler) givePet(ctx context.Context, charID int64, pet statedPet) (*ItemEffectResult, error) {
	pets, err := h.service.petService.ContractPetsWithQuality(ctx, charID, []int{pet.creature}, pet.quality)
	if err != nil {
		return nil, err
	}
	result := NewEffectResult()
	result.Pets = pets
	return result, nil
}
