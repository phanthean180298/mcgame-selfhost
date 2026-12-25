// Bags whose original text names the things to choose from, one of them for each bag, and bags that hold
// one pet of a stated quality. The quality is ten times the number in the text. The original says a pet bag
// may also hold something more but gives no odds, so it is not given until a source for the odds is found: 4190 may hold the wings 4191.
package item

import (
	"context"
	"math"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	petTableType  = 12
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
	3639: {3577, 3578},
	3942: {89, 90, 91, 92, 93, 2251},
	3962: {3846, 3847},
	4788: {4775, 4776},
	4874: {2459, 2460, 2461, 2631, 2711, 2474, 2475},
	5989: {5990, 5986, 5987, 1144},
	6633: {6302},
	6831: {434, 435, 436, 437, 802, 804},
}

var statedGearChoices = map[int][]int{
	3961: {1847, 1846},
	6633: {2226, 2225, 2224, 2274},
	4970: {1959, 1846, 1847, 1805, 1628, 1627, 1633},
}

var wings = []int{1676, 1678, 1677}

type colouredChoice struct {
	gear  []int
	color int
}

var statedWingChoices = map[int]colouredChoice{
	3376: {wings, 2}, 3377: {wings, 3}, 3846: {wings, 4},
}

type petChoice struct {
	creatures []int
	quality   float64
}

var (
	sevenPets = []int{903, 776, 876, 735, 722, 721, 1270}
	ninePets  = append(append([]int{}, sevenPets...), 1672, 2145)
)

var statedPetChoices = map[int]petChoice{
	2841: {[]int{903, 776, 876}, 1.9},
	2842: {[]int{903, 776, 876, 2145}, 1.5},
	3691: {append(append([]int{}, ninePets...), 2246, 2249), 1.9},
	3847: {sevenPets, 2.5},
	4786: {[]int{1122, 1120, 824, 1000, 1115}, 2.5},
	4817: {ninePets, 1.4},
	5266: {[]int{2073, 2075, 2076, 1671, 2074}, 2.5},
	6081: {ninePets, 1.63}, 6082: {ninePets, 1.66}, 6083: {ninePets, 1.69}, 6084: {ninePets, 1.72},
	6085: {ninePets, 1.75}, 6086: {ninePets, 1.78}, 6087: {ninePets, 1.81}, 6088: {ninePets, 1.84}, 6089: {ninePets, 1.87},
}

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
	return len(statedItemChoices[id]) > 0 || len(statedGearChoices[id]) > 0 || len(statedWingChoices[id].gear) > 0 ||
		len(statedPetChoices[id].creatures) > 0 || statedPets[id].creature > 0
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
	for _, choice := range statedWingChoices[id].gear {
		result.GiftBox.Choices = append(result.GiftBox.Choices, &GiftBoxChoice{TableType: gearTableType, ID: choice, StackNum: 1, Quality: statedWingChoices[id].color * domainitem.QualitiesPerColor})
	}
	pets := statedPetChoices[id]
	for _, creature := range pets.creatures {
		result.GiftBox.Choices = append(result.GiftBox.Choices, &GiftBoxChoice{
			TableType: petTableType, ID: creature, StackNum: 1, Quality: int(math.Round(pets.quality * 10)), PetQuality: pets.quality,
		})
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
