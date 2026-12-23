// Open-sourced by BaoLT

// Moves between the bag and the two temporary bags. The client counts temporary slots from 1 and adds
// 100 per page it had selected; the server keeps materials at 0-99 and Ma Tâm items from 100 on.
// An occupied slot only takes the same item, so nothing the temporary bag refuses can be swapped into it.
package item

import (
	"strconv"

	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const tempPageStep = 100

func (h *Handler) registerTempMoves(dispatcher *rtmp.RPCDispatcher) {
	for heart, names := range map[bool][5]string{
		false: {"addItemFromTemp", "setTempBag", "moveItemBtwTemp", "tempToBag", "delTempSlot"},
		true:  {"addMXFromTemp", "setmxTempBag", "movemxBtwTemp", "mxtempToBag", "delmxTempSlot"},
	} {
		dispatcher.Register(names[0], h.tempMove(heart, h.tempToSlot))
		dispatcher.Register(names[1], h.tempMove(heart, h.slotToTemp))
		dispatcher.Register(names[2], h.tempMove(heart, h.tempToTemp))
		dispatcher.Register(names[3], h.tempMove(heart, h.tempToFreeSlot))
		dispatcher.Register(names[4], h.tempMove(heart, h.dropTemp))
	}
	dispatcher.Register("addtItemFromBag", h.tempMove(false, h.slotToTemp))
	dispatcher.Register("addmxFromBag", h.tempMove(true, h.slotToTemp))
}

type tempAction func(ctx *rtmp.RPCContext, characterID int64, heart bool, args []interface{}) error

func (h *Handler) tempMove(heart bool, action tempAction) rtmp.HandlerFunc {
	return func(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
		characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
		if err != nil {
			return nil, pkgerrors.ErrUnauthorized
		}
		if err := action(ctx, characterID, heart, args); err != nil {
			h.logger.Warn("temporary bag move refused", zap.Int64("character_id", characterID), zap.Bool("heart", heart), zap.Error(err))
			_ = ctx.Connection.SendCallback("onMidNote", tempRefusal(err, heart))
		}
		return nil, h.sendTempBags(ctx, characterID)
	}
}

func tempRefusal(err error, heart bool) string {
	switch {
	case pkgerrors.Is(err, pkgerrors.ErrInvalidTempBagItem) && heart:
		return "Chỉ có thể đặt Ma Tâm."
	case pkgerrors.Is(err, pkgerrors.ErrInvalidTempBagItem):
		return "Chỉ có thể đặt Bảo Thạch, Lông Vũ và nguyên liệu chế tạo."
	case pkgerrors.Is(err, pkgerrors.ErrInvalidSlot):
		return "Ô này chưa mở."
	default:
		return "Không thể di chuyển vật phẩm."
	}
}

func (h *Handler) sendTempBags(ctx *rtmp.RPCContext, characterID int64) error {
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return err
	}
	items, err := h.itemService.GetAllItems(ctx.Context, characterID)
	if err != nil {
		return err
	}
	return ctx.Connection.SendCallback("updateTempBags", h.buildTBagData(char, items))
}

func tempNumbers(args []interface{}, count int) ([]int, error) {
	if len(args) < count {
		return nil, pkgerrors.ErrInvalidArgs
	}
	numbers := make([]int, 0, len(args))
	for _, arg := range args {
		number, ok := parseFlexibleInt64(arg)
		if !ok || number <= 0 {
			return nil, pkgerrors.ErrInvalidArgs
		}
		numbers = append(numbers, int(number))
	}
	return numbers, nil
}

func (h *Handler) tempIndex(ctx *rtmp.RPCContext, characterID int64, heart bool, position int) (int, error) {
	char, err := h.charService.GetByID(ctx.Context, characterID)
	if err != nil {
		return 0, err
	}
	position %= tempPageStep
	if position == 0 || position > h.itemService.TempBagSize(char, heart) {
		return 0, pkgerrors.ErrInvalidSlot
	}
	if heart {
		return domainitem.HeartBagStart + position - 1, nil
	}
	return position - 1, nil
}

func bagSlot(sid int) (int, error) {
	slotType, index := domainitem.ParseSID(sid)
	if slotType != domainitem.SlotTypeBag {
		return 0, pkgerrors.ErrInvalidSlot
	}
	return index, nil
}

func (h *Handler) shift(ctx *rtmp.RPCContext, characterID int64, from domainitem.SlotType, fromIndex int, to domainitem.SlotType, toIndex, count int) error {
	it, err := h.itemService.GetItemInSlot(ctx.Context, characterID, from, fromIndex)
	if err != nil {
		return err
	}
	existing, err := h.itemService.GetItemInSlot(ctx.Context, characterID, to, toIndex)
	if err != nil && !pkgerrors.Is(err, pkgerrors.ErrItemNotFound) {
		return err
	}
	if existing != nil && (existing.ID == it.ID || !it.CanStack(existing)) {
		return pkgerrors.ErrSlotOccupied
	}
	source := *it
	if count > 0 && count < it.StackCount {
		_, _, err = h.itemService.MoveItemPartial(ctx.Context, characterID, it.ID, to, toIndex, count)
	} else {
		err = h.itemService.MoveItem(ctx.Context, characterID, it.ID, to, toIndex)
	}
	if err != nil {
		return err
	}
	if from == domainitem.SlotTypeBag {
		h.showBagSlot(ctx, characterID, fromIndex, source.ID)
	}
	if to == domainitem.SlotTypeBag {
		h.showBagSlot(ctx, characterID, toIndex, source.ID)
	}
	return nil
}

func (h *Handler) showBagSlot(ctx *rtmp.RPCContext, characterID int64, index int, itemID int64) {
	it, err := h.itemService.GetItemInSlot(ctx.Context, characterID, domainitem.SlotTypeBag, index)
	if err != nil || it == nil {
		empty := &domainitem.Item{SlotType: domainitem.SlotTypeBag, SlotIndex: index}
		_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(itemID), empty.CalculateSID())
		return
	}
	_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(it))
}

func (h *Handler) tempToSlot(ctx *rtmp.RPCContext, characterID int64, heart bool, args []interface{}) error {
	numbers, err := tempNumbers(args, 2)
	if err != nil {
		return err
	}
	from, err := h.tempIndex(ctx, characterID, heart, numbers[0])
	if err != nil {
		return err
	}
	to, err := bagSlot(numbers[1])
	if err != nil {
		return err
	}
	count := 0
	if len(numbers) > 2 {
		count = numbers[2]
	}
	return h.shift(ctx, characterID, domainitem.SlotTypeTempBag, from, domainitem.SlotTypeBag, to, count)
}

func (h *Handler) slotToTemp(ctx *rtmp.RPCContext, characterID int64, heart bool, args []interface{}) error {
	numbers, err := tempNumbers(args, 2)
	if err != nil {
		return err
	}
	from, err := bagSlot(numbers[0])
	if err != nil {
		return err
	}
	to, err := h.tempIndex(ctx, characterID, heart, numbers[1])
	if err != nil {
		return err
	}
	return h.shift(ctx, characterID, domainitem.SlotTypeBag, from, domainitem.SlotTypeTempBag, to, 0)
}

func (h *Handler) tempToTemp(ctx *rtmp.RPCContext, characterID int64, heart bool, args []interface{}) error {
	numbers, err := tempNumbers(args, 2)
	if err != nil {
		return err
	}
	from, err := h.tempIndex(ctx, characterID, heart, numbers[0])
	if err != nil {
		return err
	}
	to, err := h.tempIndex(ctx, characterID, heart, numbers[1])
	if err != nil {
		return err
	}
	return h.shift(ctx, characterID, domainitem.SlotTypeTempBag, from, domainitem.SlotTypeTempBag, to, 0)
}

func (h *Handler) tempToFreeSlot(ctx *rtmp.RPCContext, characterID int64, heart bool, args []interface{}) error {
	numbers, err := tempNumbers(args, 1)
	if err != nil {
		return err
	}
	from, err := h.tempIndex(ctx, characterID, heart, numbers[0])
	if err != nil {
		return err
	}
	to, err := h.itemService.FirstFreeSlot(ctx.Context, characterID, domainitem.SlotTypeBag)
	if err != nil {
		return err
	}
	return h.shift(ctx, characterID, domainitem.SlotTypeTempBag, from, domainitem.SlotTypeBag, to, 0)
}

func (h *Handler) dropTemp(ctx *rtmp.RPCContext, characterID int64, heart bool, args []interface{}) error {
	if len(args) < 2 {
		return pkgerrors.ErrInvalidArgs
	}
	numbers, err := tempNumbers(args[:1], 1)
	if err != nil {
		return err
	}
	index, err := h.tempIndex(ctx, characterID, heart, numbers[0])
	if err != nil {
		return err
	}
	it, err := h.itemService.GetItemInSlot(ctx.Context, characterID, domainitem.SlotTypeTempBag, index)
	if err != nil {
		return err
	}
	_, err = h.DropItem(ctx, []interface{}{float64(it.ID), args[1]})
	return err
}
