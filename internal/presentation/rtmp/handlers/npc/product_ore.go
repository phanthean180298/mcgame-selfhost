// Ore, wood, crystal, cloth and hide on the maps: spots of type 4 whose sub type is the number of the
// material they give. The travelling merchants share the type and have no material. They are worked
// with gloves or a tool kit like the objects of type 24. Every piece draws its own level from 1 to 6
// with the odds of the manor harvest (domain/farm/harvest_levels.go), and the colour code is the level
// minus one. A rare material costs two vigor instead of one, as the help text of the panel says.
package npc

import (
	"math/rand/v2"
	"strconv"
	"strings"

	domainfarm "mcgame-server/internal/domain/farm"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
)

const (
	oreNPCType       = 4
	rareOreVigorCost = 2
	rareWoodItem     = 21
	rareCrystalItem  = 23
	rareMetalItem    = 24
	rareClothItem    = 26
	rareHideItem     = 28
)

func oreItem(npc *models.NpcTemplate) int {
	if npc == nil || int(npc.Type) != oreNPCType {
		return 0
	}
	itemID, err := strconv.Atoi(strings.TrimSpace(npc.SubType))
	if err != nil || itemID <= 0 {
		return 0
	}
	return itemID
}

func vigorCostOf(npc *models.NpcTemplate) int {
	switch oreItem(npc) {
	case rareWoodItem, rareCrystalItem, rareMetalItem, rareClothItem, rareHideItem:
		return rareOreVigorCost
	default:
		return productVigorCost
	}
}

func (h *Handler) SetOreLevelWeights(current func() domainfarm.LevelWeights) {
	h.oreLevelWeights = current
}

func (h *Handler) drawOreColor(intn func(int) int) int {
	weights := domainfarm.DefaultLevelWeights
	if h.oreLevelWeights != nil {
		weights = h.oreLevelWeights()
	}
	for color, pieces := range weights.Draw(1, intn) {
		if pieces > 0 {
			return color
		}
	}
	return 0
}

func (h *Handler) giveOre(ctx *rtmp.RPCContext, characterID int64, itemID int) error {
	template := h.getItemTemplate(itemID)
	isBound := template != nil && template.BindType > 0
	added, err := h.itemService.AddItemWithBindAndColor(ctx.Context, characterID, itemID, domainitem.ItemTypeMaterial, 1, isBound, h.drawOreColor(rand.IntN))
	if err != nil || added == nil {
		return err
	}
	return ctx.Connection.SendCallback("onAddCharactorSlot", h.itemService.BuildClientItemDTO(added))
}
