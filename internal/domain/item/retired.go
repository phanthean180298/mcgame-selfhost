// Items the owner took out of the game, the first ones on 2026-12-25: no shop sells them and nothing gives them. Their rows and
// what players already hold stay as they are. Taking an id out of this list brings the item back.
// 425, 426, 427 and 1534 filled the loyalty and the life of a pet, which are always full now.
// 5119 and 5120, taken out on 2026-12-30, are the chests of Mật Bảo recipes of level 5 and 6: every Mật Bảo is open now.
package item

var retired = map[int]bool{
	2255: true, 2260: true, 2537: true, 2538: true,
	425: true, 426: true, 427: true, 1534: true,
	4015: true, 4016: true, 4017: true, 4018: true,
	5119: true, 5120: true,
}

func IsRetired(templateID int, itemType ItemType) bool {
	return itemType != ItemTypeEquipment && retired[templateID]
}
