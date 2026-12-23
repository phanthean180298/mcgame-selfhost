// Open-sourced by BaoLT

// Mystery Furnace RPCs: MysteryExchangeItem {itemInstanceId:true} and MysteryExchangeScore
// {scoreType:count}, both with the MD5 of the second password. What is melted is taken
// before the crystals are paid, so a crash can lose goods but never pay twice. Rates and
// the melting itself are in furnace.go. A refusal answers null, which frees the panel.
package mysteryexchange

import (
	"strconv"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (h *Handler) authorizeExchange(ctx *rtmp.RPCContext, args []interface{}, rpcName string) (map[string]interface{}, int64, error) {
	if ctx.CharacterID == "" || ctx.AccountID == "" {
		return nil, 0, pkgerrors.ErrUnauthorized
	}

	if len(args) < 2 {
		h.logger.Warn(rpcName+": insufficient args",
			zap.Int("count", len(args)))
		return nil, 0, pkgerrors.ErrInvalidInput
	}

	md5pass, ok := args[1].(string)
	if !ok {
		h.logger.Warn(rpcName + ": md5pass not a string")
		return nil, 0, pkgerrors.ErrInvalidInput
	}

	if err := validateMD5Pass(md5pass); err != nil {
		h.logger.Warn(rpcName + ": md5pass input hardening failed")
		return nil, 0, pkgerrors.ErrInvalidInput
	}

	rawDict, ok := args[0].(map[string]interface{})
	if !ok {
		h.logger.Warn(rpcName + ": dict not an object")
		return nil, 0, pkgerrors.ErrInvalidInput
	}

	if len(rawDict) > maxExchangeDictSize {
		h.logger.Warn(rpcName+": dict exceeds cap",
			zap.Int("size", len(rawDict)))
		return nil, 0, pkgerrors.ErrInvalidInput
	}

	accountID, ok := accountIDFromCtx(ctx)
	if !ok {
		return nil, 0, pkgerrors.ErrUnauthorized
	}

	if h.accountRepo == nil {
		h.logger.Error(rpcName+": accountRepo not wired",
			zap.Uint32("conn_id", ctx.ConnID))
		return nil, 0, pkgerrors.ErrSystemError
	}

	account, err := h.accountRepo.FindByID(ctx.Context, accountID)
	if err != nil {
		h.logger.Warn(rpcName+": account lookup failed",
			zap.String("account_id", ctx.AccountID))
		return nil, 0, pkgerrors.ErrInvalidInput
	}

	if !account.CheckSecondaryPassword(md5pass) {
		h.logger.Warn(rpcName+": secondary password check failed",
			zap.Uint32("conn_id", ctx.ConnID))
		if ctx.Connection != nil {
			_ = utils.NotifySecondaryPasswordFailure(ctx.Connection)
		}
		return nil, 0, pkgerrors.ErrInvalidInput
	}

	charID, parseErr := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if parseErr != nil {
		return nil, 0, pkgerrors.ErrUnauthorized
	}

	return rawDict, charID, nil
}

func (h *Handler) ExchangeItem(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	h.logger.Info("MysteryExchangeItem called",
		zap.Uint32("conn_id", ctx.ConnID),
		zap.String("character_id", ctx.CharacterID))

	rawDict, charID, authErr := h.authorizeExchange(ctx, args, "MysteryExchangeItem")
	if authErr != nil {
		return nil, authErr
	}

	itemIDs, err := parseItemDict(rawDict)
	if err != nil {
		h.logger.Warn("MysteryExchangeItem: itemDict parse failed", zap.Error(err))
		return nil, pkgerrors.ErrInvalidInput
	}

	if h.inventory == nil || h.chars == nil {
		h.logger.Error("MysteryExchangeItem: services not wired",
			zap.Int64("char_id", charID))
		return nil, pkgerrors.ErrSystemError
	}

	inventory, invErr := h.inventory.GetInventory(ctx.Context, charID)
	if invErr != nil {
		h.logger.Error("MysteryExchangeItem: inventory load failed",
			zap.Int64("char_id", charID),
			zap.Error(invErr))
		return nil, pkgerrors.ErrSystemError
	}

	items, meltErr := h.meltable(inventory, itemIDs)
	if meltErr != nil {
		return nil, meltErr
	}
	crystals := h.meltItems(ctx, charID, items)
	if crystals == 0 {
		return nil, errNotMeltable
	}

	char, charErr := h.chars.GetByID(ctx.Context, charID)
	if charErr == nil && char != nil {
		if charErr = char.AddCurrency(domainchar.CurrencyMysteryCrystal, crystals); charErr == nil {
			charErr = h.chars.Save(ctx.Context, char)
		}
	}
	if charErr != nil || char == nil {
		h.logger.Error("MysteryExchangeItem: crystals not paid",
			zap.Int64("char_id", charID), zap.Int("crystals", crystals), zap.Error(charErr))
		return nil, pkgerrors.ErrSystemError
	}
	h.logger.Info("MysteryExchangeItem: success",
		zap.Int64("char_id", charID), zap.Int("items", len(items)), zap.Int("crystals", crystals))

	return map[string]interface{}{
		"num":            float64(char.MysteryCrystal),
		"mysteryCrystal": float64(char.MysteryCrystal),
	}, nil
}

func (h *Handler) ExchangeScore(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	h.logger.Info("MysteryExchangeScore called",
		zap.Uint32("conn_id", ctx.ConnID),
		zap.String("character_id", ctx.CharacterID))

	rawDict, charID, authErr := h.authorizeExchange(ctx, args, "MysteryExchangeScore")
	if authErr != nil {
		return nil, authErr
	}

	scoreEntries, err := parseScoreDict(rawDict)
	if err != nil {
		h.logger.Warn("MysteryExchangeScore: scoreDict parse failed", zap.Error(err))
		return nil, pkgerrors.ErrInvalidInput
	}

	if h.chars == nil {
		return nil, pkgerrors.ErrSystemError
	}
	char, charErr := h.chars.GetByID(ctx.Context, charID)
	if charErr != nil || char == nil {
		return nil, pkgerrors.ErrSystemError
	}
	left, crystals, meltErr := h.meltScores(ctx, char, scoreEntries)
	if meltErr != nil {
		return nil, meltErr
	}
	if addErr := char.AddCurrency(domainchar.CurrencyMysteryCrystal, crystals); addErr != nil {
		return nil, pkgerrors.ErrSystemError
	}
	if saveErr := h.chars.Save(ctx.Context, char); saveErr != nil {
		h.logger.Error("MysteryExchangeScore: save character failed", zap.Int64("char_id", charID), zap.Error(saveErr))
		return nil, pkgerrors.ErrSystemError
	}
	if ctx.Connection != nil {
		_ = ctx.Connection.SendCallback("onUPP", left)
	}
	h.logger.Info("MysteryExchangeScore: success", zap.Int64("char_id", charID), zap.Int("crystals", crystals))

	return map[string]interface{}{"num": float64(char.MysteryCrystal)}, nil
}
