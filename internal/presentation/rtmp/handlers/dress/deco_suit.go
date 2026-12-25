// Open-sourced by BaoLT

// getDecoSuitProp handler — returns decoration suit set-bonus properties.
// Args: [suitId:int, linkSuitId:int, linkId:int]
// Reply: {actName, suitIdObj, suitProp, actArr, actFlag, linkProp, actLinkSuitFlag, actLinkSuitName}
// actArr lists the shapes the player owns, so the panel lights those lines. actFlag stays false: what a
// whole set adds on top of its shapes is not in the client data and the server gives nothing for it.
package dress

import (
	"go.uber.org/zap"

	"mcgame-server/internal/infrastructure/rtmp"
)

func (h *Handler) GetDecoSuitProp(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 3 {
		return nil, nil
	}
	suitID, ok := toInt64(args[0])
	if !ok || suitID <= 0 {
		return nil, nil
	}
	linkSuitID, _ := toInt64(args[1])
	linkID, _ := toInt64(args[2])

	result := h.service.GetDecoSuitProp(int(suitID), int(linkSuitID), int(linkID))
	if result == nil {
		return nil, nil
	}

	if charID, ok := h.characterID(ctx); ok && h.decoHoleService != nil {
		state, err := h.decoHoleService.GetDecoHoleState(ctx.Context, charID)
		if err != nil {
			h.logger.Warn("owned decoration shapes not read", zap.Int64("character_id", charID), zap.Error(err))
		} else {
			result.ActArr = state.OwnedShapes()
		}
	}

	reply := map[string]interface{}{
		"actName":         result.ActName,
		"suitIdObj":       result.SuitIdObj,
		"suitProp":        result.SuitProp,
		"actArr":          result.ActArr,
		"actFlag":         result.ActFlag,
		"linkProp":        result.LinkProp,
		"actLinkSuitFlag": result.ActLinkSuitFlag,
		"actLinkSuitName": result.ActLinkSuitName,
	}
	if result.LinkFlag {
		reply["linkFlag"] = result.LinkFlag
	}
	return reply, nil
}
