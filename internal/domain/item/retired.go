// Items the owner took out of the game on 2026-12-25: no shop sells them and nothing gives them. Their rows and
// what players already hold stay as they are. Taking an id out of this list brings the item back.
package item

var retired = map[int]bool{
	2255: true, 2260: true, 2537: true, 2538: true,
	4015: true, 4016: true, 4017: true, 4018: true,
}

func IsRetired(templateID int, itemType ItemType) bool {
	return itemType != ItemTypeEquipment && retired[templateID]
}
