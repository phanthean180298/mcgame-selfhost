// Puts the display switches of the settings panel back to on, and marks every guide as seen.
package auth

import "mcgame-server/internal/infrastructure/rtmp"

var resetKeys = [...]string{"he", "am", "battleStExpan", "hc", "hn", "ac", "hm", "achat", "at", "dressHide", "flyEffect", "ag", "hpmf", "nlws", "bfr"}

func (h *Handler) SetGuideList(list func() []int) {
	h.guideList = list
}

func (h *Handler) ResetSettings(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	charID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	changes := make(map[string]interface{}, len(resetKeys))
	for _, key := range resetKeys {
		changes[key] = true
	}
	return nil, h.updateCharacterSettings(ctx.Context, charID, changes)
}

func (h *Handler) SkipGuides(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	charID, err := currentCharacterID(ctx)
	if err != nil || h.guideList == nil {
		return nil, err
	}
	return nil, h.charService.SkipGuides(ctx.Context, charID, h.guideList())
}
