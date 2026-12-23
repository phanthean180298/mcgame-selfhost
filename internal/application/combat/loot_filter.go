// Keeps monsters from dropping items whose feature does not exist yet.
package combat

import (
	domainbossloot "mcgame-server/internal/domain/bossloot"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata"
)

const equipmentTableType = 19

func isUnfinishedLoot(gm *gamedata.Manager, templateID, tableType int) bool {
	if tableType == equipmentTableType || domainbossloot.IsCurrencyRewardType(tableType) {
		return false
	}
	tpl := gm.GetItem(templateID)
	return tpl != nil && domainitem.IsUnfinished(int(tpl.ID), int(tpl.Type))
}
