// Open-sourced by BaoLT

package item

import (
	"errors"
	"math"
	"strconv"
	"strings"

	appitem "mcgame-server/internal/application/item"
	appskill "mcgame-server/internal/application/skill"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	amf0 "github.com/yutopp/go-amf0"
	"go.uber.org/zap"
)

const lifeSkillCraftMasteryGain = 20

type lifeSkillRequirement struct {
	slot        int
	templateID  int
	requiredNum int
}

var craftKinds = map[int]string{appskill.CookSkillType: "cook", appskill.MedicineSkillType: "brew"}

type lifeSkillIngredientSelection struct {
	requirement lifeSkillRequirement
	item        *domainitem.Item
}

func (h *Handler) InitLearnedSkill(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	if h.skillService == nil {
		return []map[string]interface{}{}, nil
	}

	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}

	skills, err := h.skillService.GetSkillsForCallback(ctx.Context, characterID)
	if err != nil {
		h.logger.Warn("InitLearnedSkill: failed to load skills",
			zap.Int64("character_id", characterID),
			zap.Error(err))
		return []map[string]interface{}{}, nil
	}

	return skills, nil
}

func (h *Handler) NewCook(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.craftLifeSkillRecipe(ctx, args, appskill.CookSkillType)
}

func (h *Handler) NewMedicine(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.craftLifeSkillRecipe(ctx, args, appskill.MedicineSkillType)
}

func (h *Handler) craftLifeSkillRecipe(ctx *rtmp.RPCContext, args []interface{}, expectedSkillType int) (interface{}, error) {
	if h.skillService == nil || h.itemService == nil || h.gameData == nil {
		return nil, pkgerrors.ErrSystemError
	}
	if len(args) < 2 {
		return nil, pkgerrors.ErrInvalidArgs
	}

	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}

	ingredientIDs, err := parseLifeSkillIngredientIDs(args[0])
	if err != nil {
		return nil, pkgerrors.ErrInvalidArgs
	}

	recipeSkillID64, ok := parseFlexibleInt64(args[1])
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}

	recipeTemplate, _, char, err := h.skillService.CanCraftRecipe(ctx.Context, characterID, int(recipeSkillID64), expectedSkillType)
	if err != nil {
		h.sendLifeSkillCraftError(ctx, err)
		return nil, nil
	}

	selections, err := h.buildLifeSkillSelections(ctx, characterID, recipeTemplate, ingredientIDs)
	if err != nil {
		h.sendLifeSkillCraftError(ctx, err)
		return nil, nil
	}

	gains, err := h.lifeSkillGains(recipeTemplate, selections)
	if err != nil {
		h.sendLifeSkillCraftError(ctx, err)
		return nil, nil
	}
	spends := make([]appitem.CraftSpend, 0, len(selections))
	for _, selection := range selections {
		spends = append(spends, appitem.CraftSpend{ItemID: selection.item.ID, Count: selection.requirement.requiredNum})
	}
	outcome, err := h.itemService.ExchangeForCraft(ctx.Context, characterID, spends, gains)
	if err != nil {
		h.sendLifeSkillCraftError(ctx, err)
		return nil, nil
	}
	h.sendCraftOutcome(ctx, outcome)
	ctx.Count(craftKinds[expectedSkillType], recipeSkillID64, 1)

	updatedChar, _, err := h.skillService.AddLifeSkillMastery(ctx.Context, characterID, expectedSkillType, lifeSkillCraftMasteryGain)
	if err != nil {
		h.logger.Error("Life skill craft: mastery not added",
			zap.Int64("character_id", characterID),
			zap.Error(err))
	}

	if updatedChar == nil {
		updatedChar = char
	}
	if updatedChar != nil {
		rtmputils.SendLifeSkillStateUpdate(ctx, h.logger, h.skillService, updatedChar)
	}

	h.logger.Info("Life skill craft completed",
		zap.Int64("character_id", characterID),
		zap.Int("recipe_skill_id", int(recipeSkillID64)),
		zap.Int("skill_type", expectedSkillType))

	return true, nil
}

func (h *Handler) buildLifeSkillSelections(ctx *rtmp.RPCContext, characterID int64, recipeTemplate *models.SkillTemplate, ingredientIDs map[int]int64) ([]lifeSkillIngredientSelection, error) {
	requirements, err := h.lifeSkillRequirementsForRecipe(recipeTemplate)
	if err != nil {
		return nil, err
	}

	selections := make([]lifeSkillIngredientSelection, 0, len(requirements))
	for _, requirement := range requirements {
		itemID := ingredientIDs[requirement.slot]
		if itemID <= 0 {
			return nil, pkgerrors.ErrInvalidInput
		}

		item, err := h.itemService.GetItemByID(ctx.Context, characterID, itemID)
		if err != nil {
			return nil, err
		}
		if item == nil || item.CharacterID != characterID {
			return nil, pkgerrors.ErrItemNotFound
		}
		if item.TemplateID != requirement.templateID {
			return nil, pkgerrors.ErrInvalidInput
		}

		selections = append(selections, lifeSkillIngredientSelection{
			requirement: requirement,
			item:        item,
		})
	}

	return selections, nil
}

func (h *Handler) lifeSkillGains(recipeTemplate *models.SkillTemplate, selections []lifeSkillIngredientSelection) ([]appitem.CraftGain, error) {
	isBound := false
	for _, selection := range selections {
		isBound = isBound || selection.item.IsBound
	}

	var gains []appitem.CraftGain
	for _, rewardID := range []int{int(recipeTemplate.UseItemID), int(recipeTemplate.UseItemType)} {
		if rewardID <= 0 {
			continue
		}
		rewardTemplate := h.gameData.GetItem(rewardID)
		if rewardTemplate == nil {
			return nil, pkgerrors.ErrNotFound
		}
		gains = append(gains, appitem.CraftGain{
			TemplateID: rewardID, ItemType: lifeSkillRewardItemType(rewardTemplate), Count: 1, IsBound: isBound,
		})
	}
	return gains, nil
}

func (h *Handler) lifeSkillRequirementsForRecipe(recipeTemplate *models.SkillTemplate) ([]lifeSkillRequirement, error) {
	if recipeTemplate == nil {
		return nil, pkgerrors.ErrInvalidInput
	}

	itemTemplateID := int(math.Trunc(recipeTemplate.UseItemID))
	if itemTemplateID <= 0 {
		return nil, pkgerrors.ErrNotFound
	}

	itemTemplate := h.gameData.GetItem(itemTemplateID)
	if itemTemplate == nil {
		return nil, pkgerrors.ErrNotFound
	}

	requirements := []lifeSkillRequirement{
		{slot: 1, templateID: int(math.Trunc(itemTemplate.I1)), requiredNum: int(math.Trunc(itemTemplate.N1))},
		{slot: 2, templateID: int(math.Trunc(itemTemplate.I2)), requiredNum: int(math.Trunc(itemTemplate.N2))},
		{slot: 3, templateID: int(math.Trunc(itemTemplate.I3)), requiredNum: int(math.Trunc(itemTemplate.N3))},
	}

	for _, requirement := range requirements {
		if requirement.templateID <= 0 || requirement.requiredNum <= 0 {
			return nil, pkgerrors.ErrNotFound
		}
	}

	return requirements, nil
}

func parseLifeSkillIngredientIDs(raw interface{}) (map[int]int64, error) {
	values := map[string]interface{}{}

	switch typed := raw.(type) {
	case map[string]interface{}:
		values = typed
	case amf0.ECMAArray:
		values = map[string]interface{}(typed)
	default:
		return nil, pkgerrors.ErrInvalidArgs
	}

	result := make(map[int]int64, len(values))
	for key, value := range values {
		slot, err := strconv.Atoi(strings.TrimSpace(key))
		if err != nil || slot <= 0 {
			continue
		}
		itemID, ok := parseFlexibleInt64(value)
		if !ok || itemID <= 0 {
			return nil, pkgerrors.ErrInvalidArgs
		}
		result[slot] = itemID
	}

	if len(result) == 0 {
		return nil, pkgerrors.ErrInvalidArgs
	}

	return result, nil
}

func lifeSkillRewardItemType(template *models.ItemTemplateTemplate) domainitem.ItemType {
	if template == nil {
		return domainitem.ItemTypeConsumable
	}

	switch int(math.Trunc(template.Kind)) {
	case 6:
		return domainitem.ItemTypeMaterial
	case 3:
		return domainitem.ItemTypeQuest
	default:
		return domainitem.ItemTypeConsumable
	}
}

func (h *Handler) sendLifeSkillCraftError(ctx *rtmp.RPCContext, err error) {
	if ctx == nil || ctx.Connection == nil || err == nil {
		return
	}

	message := "Không thể thực hiện kỹ năng sống"
	switch {
	case pkgerrors.Is(err, pkgerrors.ErrInventoryFull):
		message = "Túi đồ đã đầy!"
	case pkgerrors.Is(err, pkgerrors.ErrInvalidInput):
		message = "Thiếu nguyên liệu"
	case pkgerrors.Is(err, pkgerrors.ErrItemNotFound):
		message = "Thiếu nguyên liệu"
	case pkgerrors.Is(err, pkgerrors.ErrNotFound):
		message = "Thiếu dữ liệu công thức"
	case errors.Is(err, appskill.ErrLifeSkillRecipeNotFound):
		message = "Không tìm thấy công thức"
	case errors.Is(err, appskill.ErrLifeSkillRecipeNotLearned):
		message = "Chưa học công thức"
	case errors.Is(err, appskill.ErrLifeSkillRecipeLevelNotEnough):
		message = "Cấp kỹ năng sống không đủ"
	}

	_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", message)
}
