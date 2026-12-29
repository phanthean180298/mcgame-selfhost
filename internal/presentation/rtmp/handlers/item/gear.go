// Steps shared by the equipment panel calls. The gear must lie in the bag or be worn; wings and magic weapons have
// their own panels, and the client's slot (EQUIP_COMMON) takes kinds 1 to 4 and 12 only: costumes and flyers can
// have no holes, gems or stars, and pet gear has its own tab, which shares only the stars. Silver and materials are taken before a result is rolled, and an offer the player accepts is
// put on the item as it is at that moment, so changes made in between are kept. After a change of gear that is worn,
// the stats of the player or pet are reckoned anew from all that is worn, never added to the old ones.
package item

import (
	"strconv"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	gamedatamodels "mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

const (
	gearMaterialSlots = 3
	petGearKind       = 9
)

var panelGearKinds = map[int]bool{1: true, 2: true, 3: true, 4: true, 12: true}

type gearMaterial struct {
	item  *domainitem.Item
	count int
}

func isGearPlace(it *domainitem.Item) bool {
	return it.SlotType == domainitem.SlotTypeBag || it.IsEquipped()
}

func (h *Handler) carriedGear(ctx *rtmp.RPCContext, characterID, itemID int64) (*domainitem.Item, *gamedatamodels.EquiptTemplateTemplate) {
	it, err := h.itemService.GetItemByID(ctx.Context, characterID, itemID)
	if err != nil || it == nil || !it.IsEquipment() || !isGearPlace(it) || h.itemService.IsWing(it) {
		return nil, nil
	}
	tpl := h.itemService.GetEquipmentTemplate(it.TemplateID)
	if tpl == nil || !panelGearKinds[int(tpl.Kind)] {
		return nil, nil
	}
	return it, tpl
}

func gearQuality(it *domainitem.Item) int {
	color := changePrefixCurrentColorCode(it)
	if color <= 0 {
		return 0
	}
	quality := changePrefixCurrentQuality(it, color)
	if domainitem.EquipmentColorCodeFromQuality(quality) == color {
		return quality
	}
	return domainitem.EquipmentQualityFromColorCode(color, domainitem.EquipmentPrefixType(it.Properties["preNameType"]))
}

func parseGearRequest(arg interface{}) (int64, map[int]craftMaterialRef, bool) {
	request, ok := arg.(map[string]interface{})
	if !ok {
		return 0, nil, false
	}
	gearID, ok := parseFlexibleInt64(request["e"])
	if !ok || gearID <= 0 {
		return 0, nil, false
	}
	refs := make(map[int]craftMaterialRef, gearMaterialSlots)
	for slot := 1; slot <= gearMaterialSlots; slot++ {
		entry, ok := request["i"+strconv.Itoa(slot)].(map[string]interface{})
		if !ok {
			continue
		}
		idx, ok := parseFlexibleInt64(entry["idx"])
		if !ok {
			continue
		}
		temp, ok := parseFlexibleBool(entry["flag"])
		if !ok {
			temp, _ = parseFlexibleBool(entry["tempBagFlag"])
		}
		refs[slot] = craftMaterialRef{idx: idx, tempBagFlag: temp}
	}
	return gearID, refs, len(refs) > 0
}

func (h *Handler) gearMaterials(ctx *rtmp.RPCContext, characterID int64, tpl *gamedatamodels.EquiptTemplateTemplate, refs map[int]craftMaterialRef) ([]gearMaterial, int, bool) {
	materials := make([]gearMaterial, 0, gearMaterialSlots)
	places, level := make(map[int64]int), 0
	for _, need := range buildCraftRequirements(tpl) {
		ref, ok := refs[need.slot]
		if !ok {
			return nil, 0, false
		}
		it := h.featherItem(ctx, characterID, ref)
		if it == nil || it.TemplateID != need.templateID {
			return nil, 0, false
		}
		itemLevel := craftMaterialLevel(h.gameData, it)
		if level != 0 && itemLevel != level {
			return nil, 0, false
		}
		level = itemLevel
		place, seen := places[it.ID]
		if !seen {
			place = len(materials)
			places[it.ID] = place
			materials = append(materials, gearMaterial{item: it})
		}
		materials[place].count += need.requiredNum
		if materials[place].count > it.StackCount {
			return nil, 0, false
		}
	}
	return materials, level, len(materials) > 0
}

func (h *Handler) payForGear(ctx *rtmp.RPCContext, characterID, silver int64, materials []gearMaterial) bool {
	if !h.paySilver(ctx, characterID, silver) {
		return false
	}
	for _, material := range materials {
		if _, ok := h.takeStack(ctx, characterID, material.item, material.count); !ok {
			return false
		}
	}
	return true
}

func (h *Handler) storeGear(ctx *rtmp.RPCContext, characterID int64, changed *domainitem.Item) (*domainitem.Item, bool) {
	saved, err := h.itemService.SaveGear(ctx.Context, characterID, changed)
	if err != nil {
		h.logger.Error("equipment change not saved", zap.Int64("character_id", characterID), zap.Int64("item_id", changed.ID), zap.Error(err))
		return nil, false
	}
	_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(saved))
	h.refreshWearer(ctx, characterID, saved)
	return saved, true
}

func (h *Handler) refreshWearer(ctx *rtmp.RPCContext, characterID int64, changed *domainitem.Item) {
	switch {
	case changed.IsEquipped():
		h.refreshWornGear(ctx, characterID)
	case changed.SlotType == domainitem.SlotTypePetEquipped && h.petService != nil:
		wearer, err := h.petService.WearerOf(ctx.Context, characterID, changed.ID)
		if err != nil {
			h.logger.Warn("pet stats not refreshed after equipment change", zap.Int64("character_id", characterID), zap.Int64("item_id", changed.ID), zap.Error(err))
			return
		}
		rtmputils.SendPetProperty(ctx, wearer)
	}
}

func (h *Handler) refreshWornGear(ctx *rtmp.RPCContext, characterID int64) *character.Character {
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil || char == nil {
		return nil
	}
	h.itemService.ApplyCharacterElementState(ctx.Context, char)
	h.syncHPMPAfterEquipChange(ctx.Context, ctx.Connection, char)
	h.sendCharacterElementUpdate(ctx, char)
	_ = ctx.Connection.SendCallback("onEquipActiveList", h.itemService.BuildEquipActiveList(ctx.Context, characterID))
	_ = ctx.Connection.SendCallback("onInitViewProp", h.getCharacterViewProps(ctx.Context, char))
	return char
}

func (h *Handler) announceGear(ctx *rtmp.RPCContext, characterID int64, it *domainitem.Item) {
	if char, err := h.charService.GetByID(ctx.Context, characterID); err == nil && char != nil {
		h.broadcastOrangeEquipmentNotice(char.Name, it)
	}
}

func (h *Handler) hasStarLuck(ctx *rtmp.RPCContext, characterID int64) bool {
	if h.buffService == nil {
		return false
	}
	buffs, err := h.buffService.ListActive(ctx.Context, characterID)
	if err != nil {
		h.logger.Warn("star luck not read", zap.Int64("character_id", characterID), zap.Error(err))
		return false
	}
	for _, buff := range buffs {
		if buff.BuffID == appitem.StarLuckBuffID {
			return true
		}
	}
	return false
}
