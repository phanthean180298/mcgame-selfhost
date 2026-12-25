// Shop places and quest awards of items that were taken out of the game are not loaded. The rows stay in the
// database, so an item comes back by leaving the list in the item domain.
package gamedata

import "mcgame-server/internal/domain/item"

const itemTableID = 29

func isRetired(templateID, tableID float64) bool {
	return int(tableID) == itemTableID && item.IsRetired(int(templateID), item.ItemTypeConsumable)
}
