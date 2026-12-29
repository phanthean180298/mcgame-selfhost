// A precious item, above blue, is thrown away only with the second password. The client asks for it by the same rule: the colour of the template, or the colour of the item itself where the template leaves it open.
package item

import "mcgame-server/internal/domain/item"

const preciousAbove = 2

func (s *Service) IsPrecious(it *item.Item) bool {
	if color := s.templateColor(it); color >= 0 {
		return color > preciousAbove
	}
	return it.ShownColor() > preciousAbove
}

func (s *Service) templateColor(it *item.Item) int {
	if it.ItemType == item.ItemTypeEquipment {
		if tpl := s.GetEquipmentTemplate(it.TemplateID); tpl != nil {
			return int(tpl.Color)
		}
		return -1
	}
	if tpl := s.GetItemTemplate(it.TemplateID); tpl != nil {
		return int(tpl.Color)
	}
	return -1
}
