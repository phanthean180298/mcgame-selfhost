// Open-sourced by BaoLT

// Buying a bundle. Everything that can refuse it is checked before anything moves: the limit, room for all of its items
// and the money. When giving fails with nothing given yet, the money and the count go back; once an item was given the
// purchase stands, so no item is ever free.
package activity

import (
	"errors"
	"strconv"
	"strings"

	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/application/sendcombine"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	sendCombineMsgLimitReached      = "Reached purchase limit for this package"
	sendCombineMsgNotEnoughCurrency = "Not enough currency"
	sendCombineMsgInventoryIssue    = "Bag is full or reward cannot be added"
	sendCombineMsgInvalidData       = "Invalid send combine configuration"
)

func (h *Handler) BuySendCombine(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	_, characterID, err := h.characterID(ctx, "BuySendCombine")
	if err != nil {
		return nil, err
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	if h.itemService == nil || h.characterRepo == nil || h.bundles == nil {
		return nil, pkgerrors.ErrSystemError
	}

	activityID, ok := parseSendCombineActivityID(args[0])
	if !ok {
		return nil, pkgerrors.ErrInvalidInput
	}

	activity, exists := getSendCombineActivityByID(activityID)
	if !exists {
		return nil, pkgerrors.ErrInvalidInput
	}

	bought, err := h.bundles.Counts(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	currentBuyNum := bought[activityID]
	if currentBuyNum >= activity.Limit {
		h.sendSendCombineNotice(ctx, "onRedMsg", sendCombineMsgLimitReached)
		return currentBuyNum, nil
	}

	selectedAwards := selectSendCombineAwards(activity, parseSendCombineSelectFlags(args))
	grants, valid := h.sendCombineGrants(selectedAwards)
	if !valid {
		h.logger.Warn("BuySendCombine: bundle not usable", zap.String("activity_id", activityID))
		h.sendSendCombineNotice(ctx, "onRedMsg", sendCombineMsgInvalidData)
		return currentBuyNum, nil
	}
	if err := h.itemService.EnsureBagRoomForAll(ctx.Context, characterID, nil, grants); err != nil {
		if !errors.Is(err, pkgerrors.ErrInventoryFull) {
			return nil, err
		}
		h.sendSendCombineNotice(ctx, "onRedMsg", sendCombineMsgInventoryIssue)
		return currentBuyNum, nil
	}

	character, err := h.characterRepo.FindByID(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	totalCost := sendCombineDiscountTotal(selectedAwards)
	refund := character.CurrencyCheckpoint()
	currencyKey, currencyTotal, currencyTotalFloat, err := applySendCombineCost(character, activity.Currency, totalCost)
	if err != nil {
		h.sendSendCombineNotice(ctx, "onRedMsg", sendCombineMsgNotEnoughCurrency)
		return currentBuyNum, nil
	}
	newBuyNum, err := h.bundles.Take(ctx.Context, characterID, activityID, activity.Limit)
	if errors.Is(err, sendcombine.ErrLimit) {
		refund()
		h.sendSendCombineNotice(ctx, "onRedMsg", sendCombineMsgLimitReached)
		return newBuyNum, nil
	}
	if err != nil {
		refund()
		return nil, err
	}

	addedItems := make([]interface{}, 0, len(grants))
	for _, grant := range grants {
		addedItem, addErr := h.itemService.AddItemWithBind(ctx.Context, characterID, grant.TemplateID, grant.ItemType, grant.Count, grant.IsBound)
		if addErr == nil {
			addedItems = append(addedItems, addedItem)
			continue
		}
		h.logger.Error("BuySendCombine: reward not added",
			zap.Int64("character_id", characterID),
			zap.String("activity_id", activityID),
			zap.Int("template_id", grant.TemplateID),
			zap.Int("given_before", len(addedItems)),
			zap.Error(addErr))
		if len(addedItems) > 0 {
			break
		}
		refund()
		if err := h.bundles.GiveBack(ctx.Context, characterID, activityID); err != nil {
			h.logger.Error("BuySendCombine: purchase not uncounted", zap.Int64("character_id", characterID), zap.Error(err))
		}
		h.sendSendCombineNotice(ctx, "onRedMsg", sendCombineMsgInventoryIssue)
		return currentBuyNum, nil
	}

	if err := h.characterRepo.Update(ctx.Context, character); err != nil {
		return nil, err
	}

	if ctx.Connection != nil {
		for _, added := range addedItems {
			_ = ctx.Connection.SendCallback("onAddItem", added)
			_ = ctx.Connection.SendCallback("onAddCharactorSlot", added)
		}
		_ = ctx.Connection.SendCallback("onAddMoney", float64(characterID), currencyKey, float64(-totalCost), currencyTotalFloat)
		_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{currencyKey: currencyTotal})
		rtmputils.CheckBagCapacityWarning(ctx.Context, ctx.Connection, h.itemService, characterID)
	}

	h.logger.Info("BuySendCombine: purchase completed",
		zap.Uint32("conn_id", ctx.ConnID),
		zap.Int64("character_id", characterID),
		zap.String("activity_id", activityID),
		zap.Int("buy_num", newBuyNum),
		zap.Int64("total_cost", totalCost),
		zap.String("currency", activity.Currency),
		zap.Int("award_count", len(selectedAwards)))

	return newBuyNum, nil
}

func (h *Handler) SetBundlePurchases(bundles *sendcombine.Purchases) {
	h.bundles = bundles
}

func (h *Handler) sendCombineGrants(awards []sendCombineAward) ([]appitem.BagGrant, bool) {
	grants := make([]appitem.BagGrant, 0, len(awards))
	for _, award := range awards {
		templateID, err := strconv.Atoi(award.ItemID)
		if err != nil || templateID <= 0 || award.StackNum <= 0 {
			return nil, false
		}
		grants = append(grants, appitem.BagGrant{TemplateID: templateID, ItemType: h.resolveSendCombineItemType(templateID, award.ItemType), Count: award.StackNum, IsBound: award.Binded == 1})
	}
	return grants, len(grants) > 0
}

func (h *Handler) resolveSendCombineItemType(templateID int, awardItemType int) domainitem.ItemType {
	if h.gameData != nil {
		if h.gameData.GetEquipment(templateID) != nil {
			return domainitem.ItemTypeEquipment
		}
		if itemTemplate := h.gameData.GetItem(templateID); itemTemplate != nil {
			itemKind := int(itemTemplate.Kind)
			if itemKind == 1 {
				return domainitem.ItemTypeEquipment
			}
			if itemKind == 6 || itemKind == 14 {
				return domainitem.ItemTypeMaterial
			}
		}
	}

	if awardItemType == 19 {
		return domainitem.ItemTypeEquipment
	}

	return domainitem.ItemTypeConsumable
}

func parseSendCombineActivityID(value interface{}) (string, bool) {
	switch raw := value.(type) {
	case string:
		if raw == "" {
			return "", false
		}
		return raw, true
	case float64:
		return strconv.Itoa(int(raw)), true
	case int:
		return strconv.Itoa(raw), true
	case int64:
		return strconv.Itoa(int(raw)), true
	default:
		return "", false
	}
}

func parseSendCombineSelectFlags(args []interface{}) map[int]bool {
	flags := map[int]bool{
		1: false,
		2: false,
		3: false,
	}

	if len(args) > 1 {
		flags[1] = parseBoolArg(args[1])
	}
	if len(args) > 2 {
		flags[2] = parseBoolArg(args[2])
	}
	if len(args) > 3 {
		flags[3] = parseBoolArg(args[3])
	}

	return flags
}

func parseBoolArg(value interface{}) bool {
	switch raw := value.(type) {
	case bool:
		return raw
	case string:
		normalized := strings.ToLower(strings.TrimSpace(raw))
		return normalized == "true" || normalized == "1" || normalized == "yes"
	case float64:
		return raw != 0
	case int:
		return raw != 0
	case int64:
		return raw != 0
	default:
		return false
	}
}

func selectSendCombineAwards(activity sendCombineActivity, flags map[int]bool) []sendCombineAward {
	selected := make([]sendCombineAward, 0, len(activity.Award))
	for index, award := range activity.Award {
		if index == 0 {
			selected = append(selected, award)
			continue
		}

		if strings.EqualFold(award.Checkable, "false") {
			if flags[index] {
				selected = append(selected, award)
			}
			continue
		}

		selected = append(selected, award)
	}

	return selected
}

func sendCombineDiscountTotal(awards []sendCombineAward) int64 {
	var total int64
	for _, award := range awards {
		total += int64(award.Discount)
	}
	return total
}

func applySendCombineCost(characterState *domainchar.Character, currency string, cost int64) (string, interface{}, float64, error) {
	if cost <= 0 {
		return "", nil, 0, pkgerrors.ErrInvalidInput
	}

	switch strings.ToLower(strings.TrimSpace(currency)) {
	case "gold":
		if characterState.Gold < cost {
			return "", nil, 0, pkgerrors.ErrInsufficientFunds
		}
		characterState.Gold -= cost
		return "gold", characterState.Gold, float64(characterState.Gold), nil
	case "point":
		if int64(characterState.Honor) < cost {
			return "", nil, 0, pkgerrors.ErrInsufficientFunds
		}
		characterState.Honor -= int(cost)
		return "honor", characterState.Honor, float64(characterState.Honor), nil
	case "integral":
		if int64(characterState.ShopGold) < cost {
			return "", nil, 0, pkgerrors.ErrInsufficientFunds
		}
		characterState.ShopGold -= int(cost)
		return "shopGold", characterState.ShopGold, float64(characterState.ShopGold), nil
	default:
		return "", nil, 0, pkgerrors.ErrInvalidInput
	}
}

func (h *Handler) sendSendCombineNotice(ctx *rtmp.RPCContext, callbackName string, message string) {
	if ctx.Connection == nil {
		return
	}
	_ = ctx.Connection.SendCallback(callbackName, message)
}
