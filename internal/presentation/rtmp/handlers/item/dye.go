// Dye room and the pet element change. A character's color is kept in its process data, a pet's in its properties.
// The rules text asks for five flowers but the client only checks for three, so three are taken.
package item

import (
	"math"

	domainelement "mcgame-server/internal/domain/element"
	"mcgame-server/internal/gamedata/predef"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	characterDyeItem  = 2560
	petDyeItem        = 2561
	dyeItems          = 3
	dyeSilver         = 100000
	dyeMaxHue         = 360
	elementMoneyShare = 0.1

	noteNoDye       = "Không đủ vật phẩm nhuộm màu"
	noteNoSilver    = "Không đủ bạc."
	noteSameElement = "Hãy chọn nguyên tố khác với nguyên tố hiện tại của pet."
	notePetFree     = "Chỉ có pet đã khóa mới có thể đi nhuộm, vui lòng khóa pet này trước."
)

func (h *Handler) registerDye(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("changeColor", locked(&h.growthMu, h.changeColor))
	dispatcher.Register("elementPet", locked(&h.growthMu, h.changePetElement))
}

func (h *Handler) changeColor(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, _, err := wingCaller(ctx, args, 0)
	if err != nil {
		return nil, err
	}
	request, _ := lastArg(args, 0).(map[string]interface{})
	color, ok := parseFlexibleInt64(request["colorCode"])
	if !ok || color < 0 || color > dyeMaxHue {
		return nil, pkgerrors.ErrInvalidArgs
	}
	if request["isPet"] != true {
		return h.dyeCharacter(ctx, characterID, color)
	}
	petID, ok := parseFlexibleInt64(request["id"])
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}
	p, err := h.petService.FindOwnedPet(ctx.Context, characterID, petID)
	if err != nil {
		return nil, err
	}
	if !p.IsBound() {
		return growthRefused(ctx, notePetFree)
	}
	if !h.payDye(ctx, characterID, petDyeItem) {
		return nil, nil
	}
	if err := h.petService.Dye(ctx.Context, p, color); err != nil {
		return nil, err
	}
	return nil, ctx.Connection.SendCallback("onUpdatePet", float64(petID), "colorCode", color)
}

func (h *Handler) dyeCharacter(ctx *rtmp.RPCContext, characterID, color int64) (interface{}, error) {
	if !h.payDye(ctx, characterID, characterDyeItem) {
		return nil, nil
	}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	char.SetDye(color)
	if err := h.charService.Update(ctx.Context, char); err != nil {
		return nil, err
	}
	return nil, ctx.Connection.SendCallback("onUPP", map[string]interface{}{"colorCode": color})
}

func (h *Handler) payDye(ctx *rtmp.RPCContext, characterID int64, itemID int) bool {
	carried, err := h.itemService.CountCarriedItemsByTemplateID(ctx.Context, characterID, itemID)
	if err != nil || carried < dyeItems {
		_ = ctx.Connection.SendCallback("onMidNote", noteNoDye)
		return false
	}
	if !h.paySilver(ctx, characterID, dyeSilver) {
		_ = ctx.Connection.SendCallback("onMidNote", noteNoSilver)
		return false
	}
	return h.payStones(ctx, characterID, itemID, dyeItems, 0, noteNoDye, false) == nil
}

func (h *Handler) changePetElement(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, ids, err := wingCaller(ctx, args, 2)
	if err != nil {
		return nil, err
	}
	p, err := h.petService.FindOwnedPet(ctx.Context, characterID, ids[0])
	if err != nil {
		return nil, err
	}
	element := domainelement.NormalizeClientElementID(int(ids[1]))
	if element == domainelement.ClientElementNeutral || element == p.Element {
		return growthRefused(ctx, noteSameElement)
	}
	level := min(max(p.Level, 0), len(predef.BasicGetMoney)-1)
	cost := int64(math.Round(float64(predef.BasicGetMoney[level]) * elementMoneyShare))
	if cost > 0 && !h.paySilver(ctx, characterID, cost) {
		return growthRefused(ctx, noteNoSilver)
	}
	if err := h.petService.SetElement(ctx.Context, p, element); err != nil {
		return nil, err
	}
	return map[string]interface{}{"petId": p.ID, "element": element}, nil
}
