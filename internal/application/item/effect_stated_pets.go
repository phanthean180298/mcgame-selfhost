// Bags whose original text states the pets inside with their quality, some with an item beside them. Blue is
// quality 1.5 as the text of bag 4599 says. Places for the pets and room for the item are checked before
// anything is given.
package item

import (
	"context"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	bluePetQuality  = 1.5
	fairyInnerPill  = 3014
	petsInLargeBags = 12
)

type statedPetBag struct {
	pets    []int
	each    int
	quality float64
	item    int
}

func largePetBag(creature int) statedPetBag {
	return statedPetBag{pets: []int{creature}, each: petsInLargeBags, quality: bluePetQuality, item: fairyInnerPill}
}

func onePet(creature int, quality float64) statedPetBag {
	return statedPetBag{pets: []int{creature}, each: 1, quality: quality}
}

func threeBluePets(creatures ...int) statedPetBag {
	return statedPetBag{pets: creatures, each: 3, quality: bluePetQuality}
}

var statedPetBags = map[int]statedPetBag{
	2959: largePetBag(876), 2960: largePetBag(487), 2961: largePetBag(721), 2962: largePetBag(776),
	2963: largePetBag(903), 2964: largePetBag(735), 4599: largePetBag(1672), 4607: largePetBag(1270),
	6048: largePetBag(2145), 6049: largePetBag(722),
	3723: onePet(722, 1.9), 3751: onePet(953, 1.9), 3752: onePet(447, 1.9), 4598: onePet(1672, 2.3),
	4604: onePet(1672, bluePetQuality), 4645: onePet(1672, 1.99), 4646: onePet(1672, 1.95), 4647: onePet(1672, 1.9),
	5257: onePet(2073, 2.5), 5259: onePet(2075, 2.5), 5260: onePet(2076, 2.5),
	6296: onePet(2246, 1.9), 7035: onePet(2292, 1.9),
	6882: threeBluePets(2273, 2281), 6984: threeBluePets(2273, 2290), 7218: threeBluePets(2273, 2292), 7244: threeBluePets(2273, 2292),
}

type exactQualityPets interface {
	ContractPetsWithAwardQuality(ctx context.Context, charID int64, templateIDs []int, quality float64) ([]*domainpet.Pet, error)
}

type statedPetBagEffectHandler struct {
	service *Service
}

func (h *statedPetBagEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	return tpl != nil && statedPetBags[int(tpl.ID)].each > 0
}

func (h *statedPetBagEffectHandler) Apply(ctx context.Context, _ *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	pets, ok := h.service.petService.(exactQualityPets)
	if !ok {
		return nil, pkgerrors.ErrCannotUseItem
	}
	bag := statedPetBags[int(tpl.ID)]
	var beside []bagRewardSpec
	if bag.item > 0 {
		beside = []bagRewardSpec{{TemplateID: bag.item, ItemType: domainitem.ItemTypeConsumable, Count: 1, IsBound: it.IsBound}}
		if err := h.service.ensureBagCapacityForRewards(ctx, char.ID, beside); err != nil {
			return nil, err
		}
	}
	wanted := make([]int, 0, len(bag.pets)*bag.each)
	for _, creature := range bag.pets {
		for range bag.each {
			wanted = append(wanted, creature)
		}
	}
	given, err := pets.ContractPetsWithAwardQuality(ctx, char.ID, wanted, bag.quality)
	if err != nil {
		return nil, err
	}
	result := NewEffectResult()
	if len(beside) > 0 {
		if won, err := h.service.grantSpecs(ctx, char.ID, beside); err == nil {
			result = won
		}
	}
	result.Pets = given
	return result, nil
}
