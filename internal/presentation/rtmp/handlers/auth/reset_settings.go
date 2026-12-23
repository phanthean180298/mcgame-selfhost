// Puts the display switches of the settings panel back to what a new character has, and marks every guide as seen.
// The panel itself ticks every box on a reset, but several boxes hide things (models, effects, names, other
// players), so saving them as ticked would leave the player with NPCs that never finish loading.
package auth

import "mcgame-server/internal/infrastructure/rtmp"

var resetValues = map[string]bool{
	"am": true, "ac": true, "ag": true, "at": true, "achat": true, "battleStExpan": true, "flyEffect": true, "hpmf": true, "nlws": true, "bfr": true,
	"he": false, "hm": false, "hc": false, "hn": false, "dressHide": false,
}

func (h *Handler) SetGuideList(list func() []int) {
	h.guideList = list
}

func (h *Handler) ResetSettings(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	charID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	changes := make(map[string]interface{}, len(resetValues))
	for key, value := range resetValues {
		changes[key] = value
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
