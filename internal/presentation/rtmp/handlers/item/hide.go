// Open-sourced by BaoLT

// Saves the "hide costume" and "hide wings" ticks, and shows or removes the wings at once.
package item

import (
	"maps"
	"strconv"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (h *Handler) saveHideSetting(ctx *rtmp.RPCContext, char *character.Character, key string, hidden bool) error {
	settings := map[string]interface{}{}
	if existing, ok := char.PMProcessData["interfaceData"].(map[string]interface{}); ok {
		settings = maps.Clone(existing)
	}
	settings[key] = 0
	if hidden {
		settings[key] = 1
	}
	data := map[string]interface{}{}
	maps.Copy(data, char.PMProcessData)
	data["interfaceData"] = settings
	char.PMProcessData = data
	if err := h.charService.Save(ctx.Context, char); err != nil {
		return err
	}
	if h.settingsRepo == nil {
		return nil
	}
	if err := h.settingsRepo.Upsert(ctx.Context, char.ID, settings); err != nil {
		h.logger.Warn("hide setting not kept", zap.Int64("character_id", char.ID), zap.String("key", key), zap.Error(err))
	}
	return nil
}

func (h *Handler) SetWingHide(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	if len(args) == 0 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	hidden, ok := args[0].(bool)
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	if err := h.saveHideSetting(ctx, char, "wingHide", hidden); err != nil {
		return nil, err
	}
	appearance := h.itemService.BuildCharacterAppearance(ctx.Context, char.ID, char.Gender)
	if appearance.WingResCode > 0 {
		h.sendAppearanceCallbackToSelfAndScene(ctx, "onWingOn", map[string]interface{}{"cid": char.ID, "resCode": appearance.WingResCode})
		return hidden, nil
	}
	h.sendAppearanceCallbackToSelfAndScene(ctx, "onWingOff", map[string]interface{}{"cid": char.ID})
	return hidden, nil
}
