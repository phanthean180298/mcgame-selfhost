// Open-sourced by BaoLT

// Crafting and material mixing handlers for equipment creation and material upgrading.
package item

import (
	"math/rand"
	"strconv"

	appitem "mcgame-server/internal/application/item"
	domainitem "mcgame-server/internal/domain/item"
	gamedatamodels "mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type craftMaterialRef struct {
	idx         int64
	tempBagFlag bool
}

type craftRequirement struct {
	slot        int
	templateID  int
	requiredNum int
}

type craftMaterialSelection struct {
	requirement craftRequirement
	item        *domainitem.Item
}

type craftPreviewRates [4]int

func craftResultShouldBind(selections []craftMaterialSelection) bool {
	for _, selection := range selections {
		if selection.item != nil && selection.item.IsBound {
			return true
		}
	}

	return false
}

func parseCraftMaterialRefs(materials map[string]interface{}) map[int]craftMaterialRef {
	refs := make(map[int]craftMaterialRef)
	for slot := 1; slot <= 3; slot++ {
		key := strconv.Itoa(slot)
		matData, exists := materials[key]
		if !exists {
			continue
		}
		matMap, ok := matData.(map[string]interface{})
		if !ok {
			continue
		}
		idx, ok := matMap["idx"].(float64)
		if !ok {
			continue
		}
		ref := craftMaterialRef{idx: int64(idx)}
		if v, ok := matMap["tempBagFlag"].(bool); ok {
			ref.tempBagFlag = v
		}
		refs[slot] = ref
	}
	return refs
}

func buildCraftRequirements(equipTemplate *gamedatamodels.EquiptTemplateTemplate) []craftRequirement {
	if equipTemplate == nil {
		return nil
	}

	all := []craftRequirement{
		{slot: 1, templateID: int(equipTemplate.RequireItem1), requiredNum: int(equipTemplate.RequireNum1)},
		{slot: 2, templateID: int(equipTemplate.RequireItem2), requiredNum: int(equipTemplate.RequireNum2)},
		{slot: 3, templateID: int(equipTemplate.RequireItem3), requiredNum: int(equipTemplate.RequireNum3)},
	}

	requirements := make([]craftRequirement, 0, len(all))
	for _, requirement := range all {
		if requirement.templateID == 0 || requirement.requiredNum == 0 {
			continue
		}
		requirements = append(requirements, requirement)
	}
	return requirements
}

func (h *Handler) getCraftMaterialItem(ctx *rtmp.RPCContext, characterID int64, ref craftMaterialRef) (*domainitem.Item, error) {
	if ref.tempBagFlag {
		return h.itemService.GetItemInSlot(ctx.Context, characterID, domainitem.SlotTypeTempBag, int(ref.idx))
	}
	it, err := h.itemService.GetItemByID(ctx.Context, characterID, ref.idx)
	if err != nil {
		return nil, err
	}
	if it.SlotType != domainitem.SlotTypeBag {
		return nil, pkgerrors.ErrItemNotFound
	}
	return it, nil
}

func (h *Handler) resolveCraftMaterials(ctx *rtmp.RPCContext, characterID int64, materials map[string]interface{}, equipTemplate *gamedatamodels.EquiptTemplateTemplate, logPrefix string) ([]craftMaterialSelection, bool) {
	refs := parseCraftMaterialRefs(materials)
	if len(refs) == 0 {
		return nil, false
	}

	requirements := buildCraftRequirements(equipTemplate)
	if int(equipTemplate.Makable) != 1 || len(requirements) == 0 {
		h.logger.Warn(logPrefix+": equipment cannot be made",
			zap.Int64("char_id", characterID),
			zap.Int64("equipment_id", equipTemplate.ID))
		return nil, false
	}
	selections := make([]craftMaterialSelection, 0, len(requirements))
	for _, requirement := range requirements {
		ref, ok := refs[requirement.slot]
		if !ok {
			h.logger.Warn(logPrefix+": missing required material slot",
				zap.Int64("char_id", characterID),
				zap.Int("material_slot", requirement.slot),
				zap.Int("required_template_id", requirement.templateID),
				zap.Int("required_num", requirement.requiredNum))
			return nil, false
		}

		it, err := h.getCraftMaterialItem(ctx, characterID, ref)
		if err != nil || it == nil {
			h.logger.Warn(logPrefix+": material not found",
				zap.Int64("char_id", characterID),
				zap.Int("material_slot", requirement.slot),
				zap.Int64("material_ref", ref.idx),
				zap.Bool("temp_bag", ref.tempBagFlag))
			return nil, false
		}

		if it.TemplateID != requirement.templateID {
			h.logger.Warn(logPrefix+": material template mismatch",
				zap.Int64("char_id", characterID),
				zap.Int("material_slot", requirement.slot),
				zap.Int("required_template_id", requirement.templateID),
				zap.Int("actual_template_id", it.TemplateID))
			return nil, false
		}

		if it.StackCount < requirement.requiredNum {
			h.logger.Warn(logPrefix+": insufficient material stack",
				zap.Int64("char_id", characterID),
				zap.Int("material_slot", requirement.slot),
				zap.Int("required_template_id", requirement.templateID),
				zap.Int("required_num", requirement.requiredNum),
				zap.Int("actual_num", it.StackCount))
			return nil, false
		}

		selections = append(selections, craftMaterialSelection{
			requirement: requirement,
			item:        it,
		})
	}

	return selections, true
}

func (h *Handler) NewMake(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 2 {
		return nil, pkgerrors.ErrInvalidArgs
	}

	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}

	materials, ok1 := args[0].(map[string]interface{})
	recipeID, ok2 := parseFlexibleInt64(args[1])
	if !ok1 || !ok2 {
		h.logger.Warn("NewMake: invalid args", zap.Any("args", args))
		return nil, pkgerrors.ErrInvalidArgs
	}

	if len(parseCraftMaterialRefs(materials)) == 0 {
		return map[string]interface{}{"flag": false}, nil
	}

	equipTemplate := h.gameData.GetEquipment(int(recipeID))
	if equipTemplate == nil {
		h.logger.Warn("NewMake: equipment template not found",
			zap.Int("recipe_id", int(recipeID)))
		return map[string]interface{}{"flag": false}, nil
	}

	selections, ok := h.resolveCraftMaterials(ctx, characterID, materials, equipTemplate, "NewMake")
	if !ok {
		return map[string]interface{}{"flag": false}, nil
	}

	customRates, useCustomRates, blockedByLevel := resolveCustomCraftPreviewRates(h.gameData, selections, equipTemplate)
	if blockedByLevel {
		h.logger.Warn("NewMake: level 6 materials require equipment level 60 or higher",
			zap.Int64("char_id", characterID),
			zap.Int("recipe_id", int(recipeID)),
			zap.Int("equipment_level", craftEquipmentLevel(equipTemplate)))
		return map[string]interface{}{"flag": false}, nil
	}

	previewRates := customRates
	if !useCustomRates {
		previewRates = fallbackCraftRates(selections, equipTemplate)
	}
	selectedPreviewIndex := selectCraftPreviewIndex(previewRates, rand.Float64())
	resultTier := craftResultColorCodeFromPreviewIndex(selectedPreviewIndex)

	resultShouldBind := craftResultShouldBind(selections)
	spends := make([]appitem.CraftSpend, 0, len(selections))
	for _, selection := range selections {
		spends = append(spends, appitem.CraftSpend{ItemID: selection.item.ID, Count: selection.requirement.requiredNum})
	}
	outcome, err := h.itemService.ExchangeForCraft(ctx.Context, characterID, spends, []appitem.CraftGain{{
		TemplateID: int(recipeID), ItemType: domainitem.ItemTypeEquipment, Count: 1, IsBound: resultShouldBind, ColorCode: resultTier,
	}})
	if err != nil {
		h.logger.Warn("NewMake: materials not exchanged",
			zap.Int64("char_id", characterID),
			zap.Int("recipe_id", int(recipeID)),
			zap.Error(err))
		return map[string]interface{}{"flag": false}, nil
	}
	resultItem := outcome.Added[0]
	h.sendCraftOutcome(ctx, &appitem.CraftOutcome{Spent: outcome.Spent})

	if selectedPreviewIndex > 0 {
		craftedQuality := craftQualityFromPreviewSelection(selectedPreviewIndex, previewRates, rand.Float64())
		updatedResultItem, updateErr := h.itemService.UpdateCraftedEquipmentQuality(ctx.Context, resultItem.ID, craftedQuality)
		if updateErr != nil {
			h.logger.Warn("NewMake: failed to persist crafted equipment quality",
				zap.Int64("char_id", characterID),
				zap.Int64("item_id", resultItem.ID),
				zap.Int("recipe_id", int(recipeID)),
				zap.Int("result_tier", resultTier),
				zap.Int("preview_index", selectedPreviewIndex),
				zap.Int("quality", craftedQuality),
				zap.Error(updateErr))
		} else {
			resultItem = updatedResultItem
		}
	}

	updatedResultItem, updateErr := h.itemService.AssignRandomEquipmentElement(ctx.Context, resultItem.ID)
	if updateErr != nil {
		h.logger.Warn("NewMake: failed to assign crafted equipment element",
			zap.Int64("char_id", characterID),
			zap.Int64("item_id", resultItem.ID),
			zap.Int("recipe_id", int(recipeID)),
			zap.Error(updateErr))
	} else {
		resultItem = updatedResultItem
	}

	crafterName := ""
	if h.charService != nil {
		char, charErr := h.charService.GetByID(ctx.Context, characterID)
		if charErr != nil {
			h.logger.Warn("NewMake: failed to load character for crafted maker",
				zap.Int64("char_id", characterID),
				zap.Int64("item_id", resultItem.ID),
				zap.Error(charErr))
		} else if char != nil && char.Name != "" {
			crafterName = char.Name
			updatedResultItem, makerErr := h.itemService.UpdateEquipmentMaker(ctx.Context, resultItem.ID, char.Name)
			if makerErr != nil {
				h.logger.Warn("NewMake: failed to persist crafted equipment maker",
					zap.Int64("char_id", characterID),
					zap.Int64("item_id", resultItem.ID),
					zap.String("maker", char.Name),
					zap.Error(makerErr))
			} else {
				resultItem = updatedResultItem
			}
		}
	}

	ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(resultItem))
	h.broadcastOrangeEquipmentNotice(crafterName, resultItem)

	h.logger.Info("Item crafted successfully",
		zap.Int64("char_id", characterID),
		zap.Int("recipe_id", int(recipeID)),
		zap.Int64("result_item_id", resultItem.ID),
		zap.Bool("result_bound", resultShouldBind),
		zap.Int("preview_index", selectedPreviewIndex),
		zap.Int("result_tier", resultTier))

	h.checkBagCapacityWarning(ctx, characterID)

	return map[string]interface{}{"flag": true}, nil
}

func (h *Handler) GetMakeColor(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 2 {
		return nil, pkgerrors.ErrInvalidArgs
	}

	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}

	materials, ok1 := args[0].(map[string]interface{})
	recipeID, ok2 := parseFlexibleInt64(args[1])
	if !ok1 || !ok2 {
		h.logger.Warn("GetMakeColor: invalid args", zap.Any("args", args))
		return nil, pkgerrors.ErrInvalidArgs
	}

	if len(parseCraftMaterialRefs(materials)) == 0 {
		return map[string]interface{}{"canMake": false, "flag": 0}, nil
	}

	equipTemplate := h.gameData.GetEquipment(int(recipeID))
	if equipTemplate == nil {
		h.logger.Warn("GetMakeColor: equipment template not found",
			zap.Int("recipe_id", int(recipeID)))
		return map[string]interface{}{"canMake": false, "flag": 1}, nil
	}

	selections, ok := h.resolveCraftMaterials(ctx, characterID, materials, equipTemplate, "GetMakeColor")
	if !ok {
		return map[string]interface{}{"canMake": false, "flag": 1}, nil
	}

	customRates, useCustomRates, blockedByLevel := resolveCustomCraftPreviewRates(h.gameData, selections, equipTemplate)
	if blockedByLevel {
		h.logger.Warn("GetMakeColor: level 6 materials require equipment level 60 or higher",
			zap.Int64("char_id", characterID),
			zap.Int("recipe_id", int(recipeID)),
			zap.Int("equipment_level", craftEquipmentLevel(equipTemplate)))
		return map[string]interface{}{"canMake": false, "flag": 1}, nil
	}
	if useCustomRates {
		return map[string]interface{}{
			"canMake":      true,
			"colorPerList": craftPreviewRatesToDTO(customRates),
			"flag":         0,
		}, nil
	}

	return map[string]interface{}{
		"canMake":      true,
		"colorPerList": craftPreviewRatesToDTO(fallbackCraftRates(selections, equipTemplate)),
		"flag":         0,
	}, nil
}
