// Composing: 2 to 5 pieces of one stack are spent for a chance at one better piece. Materials gain
// one colour, gems become the next gem of the template. The chances are the client's: 20% a piece,
// 6% a piece for purple materials, and there the VIP right adds its percentage. A full bag refuses
// the whole composing and nothing is spent.
package item

import (
	"math/rand/v2"
	"strconv"
	"time"

	appitem "mcgame-server/internal/application/item"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	composeMinPieces     = 2
	composeMaxPieces     = 5
	composeRate          = 20.0
	composePurpleRate    = 6.0
	materialPurple       = 4
	materialOrange       = 5
	materialKind         = 6
	guildMaterialID      = 2039
	vipRightMaterialMix  = 8
	composedItemLinkType = 29
)

type composeRequest struct {
	characterID int64
	pieces      int
	slotRef     int64
	fromTempBag bool
	source      *domainitem.Item
	template    *models.ItemTemplateTemplate
}

type composeProduct struct {
	template *models.ItemTemplateTemplate
	color    int
	shown    int
	rate     float64
}

func (h *Handler) readComposeRequest(ctx *rtmp.RPCContext, args []interface{}) (*composeRequest, error) {
	if len(args) < 3 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	pieces, okPieces := parseFlexibleInt64(args[0])
	slotRef, okRef := parseFlexibleInt64(args[1])
	if !okPieces || !okRef {
		return nil, pkgerrors.ErrInvalidArgs
	}
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	fromTempBag, _ := args[2].(bool)
	req := &composeRequest{characterID: characterID, pieces: int(pieces), slotRef: slotRef, fromTempBag: fromTempBag}

	source, err := h.getCraftMaterialItem(ctx, characterID, craftMaterialRef{idx: slotRef, tempBagFlag: fromTempBag})
	if err != nil || source == nil || source.IsEquipment() {
		return req, nil
	}
	req.source = source
	req.template = h.gameData.GetItem(source.TemplateID)
	return req, nil
}

func (h *Handler) materialProduct(ctx *rtmp.RPCContext, req *composeRequest) (composeProduct, bool) {
	tpl := req.template
	if tpl == nil || (int(tpl.Kind) != materialKind && tpl.ID != guildMaterialID) {
		return composeProduct{}, false
	}
	color := req.source.ColorCode
	if color <= 0 {
		color = max(int(tpl.Color), 0)
	}
	if color >= materialOrange {
		return composeProduct{}, false
	}
	rate := float64(req.pieces) * composeRate
	if color == materialPurple {
		rate = float64(req.pieces)*composePurpleRate + h.vipMaterialBonus(ctx, req.characterID)
	}
	return composeProduct{template: tpl, color: color + 1, shown: color + 1, rate: rate}, true
}

func (h *Handler) jewelProduct(req *composeRequest) (composeProduct, bool) {
	if req.template == nil || int(req.template.Type) != jewelItemType || req.template.NextJewelTid <= 0 {
		return composeProduct{}, false
	}
	next := h.gameData.GetItem(int(req.template.NextJewelTid))
	if next == nil {
		return composeProduct{}, false
	}
	return composeProduct{template: next, shown: int(next.Color), rate: float64(req.pieces) * composeRate}, true
}

func (h *Handler) vipMaterialBonus(ctx *rtmp.RPCContext, characterID int64) float64 {
	right := h.gameData.GetPmRight(vipRightMaterialMix)
	if right == nil || h.charService == nil {
		return 0
	}
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil || char == nil {
		return 0
	}
	byLevel := []float64{0, right.Value1, right.Value2, right.Value3, right.Value4, right.Value5, right.Value6, right.Value7, right.Value8, right.Value9}
	level := char.CurrentPMLevel(time.Now())
	if level < 0 || level >= len(byLevel) {
		return 0
	}
	return byLevel[level]
}

func (h *Handler) compose(ctx *rtmp.RPCContext, req *composeRequest, product composeProduct, all bool) (interface{}, error) {
	refused := map[string]interface{}{"flag": false}
	if req.pieces < composeMinPieces || req.pieces > composeMaxPieces || req.source.StackCount < req.pieces {
		return refused, nil
	}

	tries := 1
	if all {
		tries = req.source.StackCount / req.pieces
	}
	made := 0
	for range tries {
		if rand.Float64()*100 < product.rate {
			made++
		}
	}

	var gains []appitem.CraftGain
	if made > 0 {
		gains = append(gains, appitem.CraftGain{
			TemplateID: int(product.template.ID), ItemType: req.source.ItemType, Count: made,
			IsBound: req.source.IsBound, ColorCode: product.color,
		})
	}
	outcome, err := h.itemService.ExchangeForCraft(ctx.Context, req.characterID,
		[]appitem.CraftSpend{{ItemID: req.source.ID, Count: tries * req.pieces}}, gains)
	if pkgerrors.Is(err, pkgerrors.ErrInventoryFull) {
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", "Túi đồ đã đầy!")
		return map[string]interface{}{}, nil
	}
	if err != nil {
		h.logger.Error("Composing failed", zap.Int64("character_id", req.characterID), zap.Int64("item_id", req.source.ID), zap.Error(err))
		return refused, nil
	}

	h.sendCraftOutcome(ctx, outcome)
	if made > 0 {
		_ = ctx.Connection.SendCallback("onAddItem", map[string]interface{}{
			"t": composedItemLinkType, "i": int(product.template.ID), "n": product.template.Name,
			"c": product.shown, "q": product.shown, "tt": int(product.template.Kind), "s": "",
		})
		h.checkBagCapacityWarning(ctx, req.characterID)
	}

	slotID := req.source.ID
	if req.fromTempBag {
		slotID = req.slotRef
	}
	return map[string]interface{}{
		"slotId":   float64(slotID),
		"num":      float64(outcome.Spent[0].Item.StackCount),
		"flag":     made > 0,
		"finalNum": float64(made),
	}, nil
}

func (h *Handler) sendCraftOutcome(ctx *rtmp.RPCContext, outcome *appitem.CraftOutcome) {
	for _, stack := range outcome.Spent {
		if stack.Gone() {
			_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(stack.Item.ID), float64(stack.OldSID))
			continue
		}
		_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(stack.Item))
	}
	for _, it := range outcome.Added {
		_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(it))
	}
}
