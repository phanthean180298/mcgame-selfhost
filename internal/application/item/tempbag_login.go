// Open-sourced by BaoLT

// Temporary-bag (Túi Tạm) payload shared by the getTBag RPC and the onChooseCharactor login snapshot.
// The client lists both bags by a position counted from 1 and reads the short keys t, n, b and c.
package item

import (
	"strconv"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
)

const heartBagBase = 12

var tempPageSizes = [...]int{6, 6, 12, 12, 12}

func (s *Service) TempBagSize(char *domainchar.Character, heart bool) int {
	size, pages := 0, char.TempBagSlots
	if heart {
		size, pages = heartBagBase, char.MxTempBagSlots
	}
	for i := range min(max(pages, 0), len(tempPageSizes)) {
		size += tempPageSizes[i]
	}
	return size
}

func (s *Service) tempEntry(it *domainitem.Item) map[string]interface{} {
	entry := s.BuildClientItemDTO(it)
	entry["t"] = it.TemplateID
	entry["n"] = it.StackCount
	entry["b"] = entry["binded"]
	entry["c"] = entry["color"]
	return entry
}

func (s *Service) BuildTBagPayload(char *domainchar.Character, items []*domainitem.Item) map[string]interface{} {
	materials, hearts := map[string]interface{}{}, map[string]interface{}{}
	for _, it := range items {
		switch {
		case it == nil || it.SlotType != domainitem.SlotTypeTempBag:
		case it.SlotIndex >= domainitem.HeartBagStart:
			hearts[strconv.Itoa(it.SlotIndex-domainitem.HeartBagStart+1)] = s.tempEntry(it)
		default:
			materials[strconv.Itoa(it.SlotIndex+1)] = s.tempEntry(it)
		}
	}
	return map[string]interface{}{
		"tempList":    materials,
		"tempBag":     map[string]interface{}{},
		"tempSlotNum": s.TempBagSize(char, false),
		"tempbagNum":  min(max(char.TempBagSlots, 0), len(tempPageSizes)),
		"curNum":      len(materials),
		"ot":          0,
		"dire":        0,
		"mx": map[string]interface{}{
			"tempSlotNum": s.TempBagSize(char, true),
			"tempbagNum":  min(max(char.MxTempBagSlots, 0), len(tempPageSizes)),
			"curNum":      len(hearts),
			"tempBag":     map[string]interface{}{},
			"tempList":    hearts,
		},
	}
}
