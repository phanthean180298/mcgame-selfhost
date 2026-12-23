// Bank panel calls: sort the bank, and move one item between bank and bag with a double click.
package item

import (
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
	"strconv"
)

func (h *Handler) BankSort(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	return h.sortSlots(ctx, characterID, domainitem.SlotTypeBank)
}

func (h *Handler) BagToBank(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	sid, ok := parseFlexibleInt64(args[0])
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}
	target := domainitem.SlotTypeBank
	if from, _ := domainitem.ParseSID(int(sid)); from == domainitem.SlotTypeBank {
		target = domainitem.SlotTypeBag
	} else if from != domainitem.SlotTypeBag {
		return nil, pkgerrors.ErrInvalidArgs
	}
	index, err := h.itemService.FirstFreeSlot(ctx.Context, characterID, target)
	if err != nil {
		_ = ctx.Connection.SendCallback("onMidNote", "Không còn ô trống.")
		return nil, nil
	}
	free := &domainitem.Item{SlotType: target, SlotIndex: index}
	return h.MoveItem(ctx, []interface{}{float64(sid), float64(free.CalculateSID())})
}
