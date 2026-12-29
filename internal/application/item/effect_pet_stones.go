// Open-sourced by BaoLT

// Bags that hold a pet equipment stone or a pet talent stone. The item text names the
// stone, and the ids of each series run in a fixed order of property, colour and level,
// so the stone is worked out from the item id. Bags that let the player choose a stone
// are not here.
package item

import (
	"context"
	"fmt"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	petStoneBagFirst       = 6006
	petStoneRandomFirst    = 6040
	petStoneRandomLast     = 6044
	petStoneBagLevel       = 5
	talentBagFirst         = 4196
	talentBagLast          = 4535
	talentHurtBagLast      = 4575
	talentLevels           = 5
	talentHurtBagsPerProp  = 20
	talentColors           = 4
	talentPhysicalHurtProp = 62
	talentMagicHurtProp    = 63
)

var petStoneBagProps = []int{1, 2, 4, 5, 6, 7, 13, 31, 11, 10, 8, 9, 61, 34, 72, 44, 43, 46, 45, 52, 53, 54}

var talentBagProps = []int{1, 2, 6, 7, 4, 5, 9, 8, 31, 13, 32, 58, 10, 11, 59, 60, 61}

var talentRandomBags = map[int]StoneSpec{
	4626: {Color: 3, Level: 2}, 4627: {Color: 3, Level: 1},
	4628: {Color: 2, Level: 2}, 4629: {Color: 2, Level: 1},
}

type StoneSpec struct {
	PropType int
	Color    int
	Level    int
}

type GrantedStone struct {
	Name     string
	Callback string
	Payload  interface{}
}

type ClientPush struct {
	Method  string
	Payload interface{}
}

type StoneGranter interface {
	GrantStone(ctx context.Context, charID int64, spec StoneSpec) (GrantedStone, error)
}

func (s *Service) SetStoneGranters(petStones, talentStones StoneGranter) {
	s.petStoneGranter, s.talentStoneGranter = petStones, talentStones
}

func petStoneBagSpec(id int) (StoneSpec, bool) {
	if index := id - petStoneBagFirst; index >= 0 && index < len(petStoneBagProps) {
		return StoneSpec{PropType: petStoneBagProps[index], Level: petStoneBagLevel}, true
	}
	if id >= petStoneRandomFirst && id <= petStoneRandomLast {
		return StoneSpec{Level: id - petStoneRandomFirst + 1}, true
	}
	return StoneSpec{}, false
}

func talentBagSpec(id int) (StoneSpec, bool) {
	if spec, ok := talentRandomBags[id]; ok {
		return spec, true
	}
	if id >= talentBagFirst && id <= talentBagLast {
		index := id - talentBagFirst
		perColor := len(talentBagProps) * talentLevels
		within := index % perColor
		return StoneSpec{PropType: talentBagProps[within/talentLevels], Color: index/perColor + 1, Level: within%talentLevels + 1}, true
	}
	if id > talentBagLast && id <= talentHurtBagLast {
		index := id - talentBagLast - 1
		prop := talentMagicHurtProp
		if index >= talentHurtBagsPerProp {
			prop = talentPhysicalHurtProp
		}
		within := index % talentHurtBagsPerProp
		return StoneSpec{PropType: prop, Color: talentColors - within/talentLevels, Level: within%talentLevels + 1}, true
	}
	return StoneSpec{}, false
}

type stoneBagEffectHandler struct {
	service *Service
}

func (h *stoneBagEffectHandler) CanHandle(tpl *models.ItemTemplateTemplate) bool {
	if tpl == nil {
		return false
	}
	_, petStone := petStoneBagSpec(int(tpl.ID))
	_, talent := talentBagSpec(int(tpl.ID))
	return petStone || talent
}

func (h *stoneBagEffectHandler) Apply(ctx context.Context, uctx *UseContext, char *character.Character, it *domainitem.Item, tpl *models.ItemTemplateTemplate) (*ItemEffectResult, error) {
	if h.service == nil {
		return nil, pkgerrors.ErrCannotUseItem
	}
	granter := h.service.petStoneGranter
	spec, ok := petStoneBagSpec(int(tpl.ID))
	if !ok {
		granter = h.service.talentStoneGranter
		spec, ok = talentBagSpec(int(tpl.ID))
	}
	if !ok || granter == nil {
		return nil, pkgerrors.ErrCannotUseItem
	}
	granted, err := granter.GrantStone(ctx, char.ID, spec)
	if err != nil {
		return nil, err
	}
	result := NewEffectResult()
	result.Message, result.WonName = fmt.Sprintf("Bạn nhận được %s.", granted.Name), granted.Name
	if granted.Callback != "" {
		result.ClientPushes = []ClientPush{{Method: granted.Callback, Payload: granted.Payload}}
	}
	return result, nil
}
