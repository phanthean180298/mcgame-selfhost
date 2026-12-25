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

func somePets(creature, count int, quality float64) statedPetBag {
	return statedPetBag{pets: []int{creature}, each: count, quality: quality}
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
	1806: onePet(455, 2.3), 1808: onePet(488, 2.3), 1809: onePet(87, 2.3), 1810: onePet(71, 2.3), 1811: onePet(487, 2.3),
	1812: onePet(486, 2.3), 1813: onePet(447, 2.3), 1814: onePet(19, 2.3), 1815: onePet(20, 2.3),
	4648: onePet(902, 1.9), 4649: onePet(921, 1.9), 4650: onePet(1270, 1.9), 4651: onePet(735, 1.9), 4655: onePet(903, 1.9),
	4656: onePet(776, 1.9), 4657: onePet(876, 1.9), 4658: onePet(722, 1.9), 4659: onePet(721, 1.9), 4660: onePet(488, 1.9),
	6502: onePet(2249, 1.9), 6583: onePet(2273, 1.9), 6694: onePet(2277, 1.9),
	1178: onePet(455, bluePetQuality), 1310: onePet(91, bluePetQuality), 1398: onePet(447, bluePetQuality), 1529: onePet(487, bluePetQuality), 1532: onePet(488, bluePetQuality),
	1625: onePet(87, bluePetQuality), 1877: onePet(486, bluePetQuality), 2019: onePet(71, bluePetQuality), 2084: onePet(721, bluePetQuality), 2085: onePet(722, bluePetQuality),
	2128: onePet(735, bluePetQuality), 2262: onePet(776, bluePetQuality), 2516: onePet(876, bluePetQuality), 2789: onePet(903, bluePetQuality), 2815: onePet(953, bluePetQuality),
	3312: onePet(1151, bluePetQuality), 3402: onePet(1177, bluePetQuality), 3624: onePet(1270, bluePetQuality), 5233: onePet(2071, bluePetQuality), 6132: onePet(2221, bluePetQuality),
	6501: onePet(2249, bluePetQuality), 6582: onePet(2273, bluePetQuality), 6693: onePet(2277, bluePetQuality),
	2087: onePet(565, 1.3),
	2088: onePet(565, 1.4), 2897: onePet(876, 1.4),
	3734: onePet(1115, 2.5), 5258: onePet(2074, 2.5),
	2848: somePets(903, 4, 1.9), 3337: somePets(1088, 4, bluePetQuality), 3338: somePets(1088, 5, 1.9),
	3314: largePetBag(1088), 3355: largePetBag(1151), 3576: largePetBag(488),
	5937: onePet(2145, bluePetQuality), 6797: onePet(2279, bluePetQuality), 6861: onePet(2281, bluePetQuality), 6974: onePet(2290, bluePetQuality),
	6798: onePet(2279, 1.9), 6860: onePet(2281, 1.9), 6973: onePet(2290, 1.9),
	6716: threeBluePets(2273, 2277),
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
