// The last two pages of the bag take only their own things: one is for quests, the other for pets.
// Every way of moving a thing is checked here, and in a swap both things must fit where they go.
package item

import (
	"slices"

	"mcgame-server/internal/domain/item"
	pkgerrors "mcgame-server/pkg/errors"
)

const petGearKind = 9

var (
	questPageTypes = []int{508, 509, 550}
	petPageTypes   = []int{507, 508, 512, 513, 550}

	ErrQuestPage = pkgerrors.Refusal("Chỉ vật phẩm nhiệm vụ mới đặt được ở đây.")
	ErrPetPage   = pkgerrors.Refusal("Chỉ vật phẩm thú cưng mới đặt được ở đây.")
)

func (s *Service) FitsPage(it *item.Item, slotType item.SlotType) error {
	switch slotType {
	case it.SlotType:
		return nil
	case item.SlotTypeQuestBag:
		if it.ItemType != item.ItemTypeQuest && (it.IsEquipment() || !s.hasType(it, questPageTypes)) {
			return ErrQuestPage
		}
	case item.SlotTypePetItemBag:
		if !s.isPetThing(it) {
			return ErrPetPage
		}
	}
	return nil
}

func (s *Service) isPetThing(it *item.Item) bool {
	if !it.IsEquipment() {
		return s.hasType(it, petPageTypes)
	}
	if s.gameDataRec == nil {
		return false
	}
	template := s.gameDataRec.GetEquipment(it.TemplateID)
	return template != nil && int(template.Kind) == petGearKind
}

func (s *Service) hasType(it *item.Item, types []int) bool {
	if s.gameDataRec == nil {
		return false
	}
	template := s.gameDataRec.GetItem(it.TemplateID)
	return template != nil && slices.Contains(types, int(template.Type))
}
