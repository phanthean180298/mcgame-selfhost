// Bags that let the player pick their reward (itemMultitoSel, selMultiItemByIdx). The bag is taken
// before the first reward is given, and comes back if that reward cannot be given. The client keeps
// the position of every choice for the whole dialog, so a taken choice becomes an empty place instead
// of moving the others. Picks that are paid for but not taken yet are offered again when the player
// opens another choice bag. Items without an effect answer with a note from here too, and the call then
// ends without an error, because the connection would show the error's English text next to the note.
package item

import (
	"context"
	"errors"
	"strconv"

	appitem "mcgame-server/internal/application/item"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	noteNotUsableYet   = "Vật phẩm này chưa dùng được."
	noteOnlyInBattle   = "Vật phẩm này chỉ dùng được khi chiến đấu."
	noteNotInBattle    = "Vật phẩm này không dùng được khi chiến đấu."
	noteNoMore         = "Không thể dùng thêm vật phẩm này lúc này."
	noteBagFull        = "Túi đã đầy."
	noteLevelTooLow    = "Cấp độ không đủ!"
	targetIsPet        = 2
	choiceTablePet     = 12
	choiceTableEquip   = 19
	choiceRefused      = -1
	choiceBagsFinished = 0
)

func (h *Handler) noticeCannotUse(ctx *rtmp.RPCContext, err error, templateID int) bool {
	note := cannotUseNote(err, templateID)
	if note == "" {
		return false
	}
	_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", note)
	return true
}

func cannotUseNote(err error, templateID int) string {
	var refusal appitem.UseRefusal
	switch {
	case errors.As(err, &refusal):
		return refusal.Error()
	case pkgerrors.Is(err, pkgerrors.ErrInventoryFull):
		return noteBagFull
	case pkgerrors.Is(err, pkgerrors.ErrInsufficientLevel):
		return noteLevelTooLow
	case pkgerrors.Is(err, pkgerrors.ErrCannotStack):
		return noteNoMore
	case pkgerrors.Is(err, pkgerrors.ErrCannotUseItem) && appitem.IsBattleMedicine(templateID):
		return noteOnlyInBattle
	case pkgerrors.Is(err, pkgerrors.ErrCannotUseItem):
		return noteNotUsableYet
	}
	return ""
}

func (h *Handler) offerChoices(ctx *rtmp.RPCContext, characterID int64, bag *domainitem.Item, box *appitem.GiftBoxData) {
	h.pendingGiftBoxesMu.Lock()
	pending := h.pendingGiftBoxes[characterID]
	if pending == nil || !pending.Paid {
		pending = &pendingGiftBox{
			ItemID:  bag.ID,
			SlotSID: bag.CalculateSID(),
			Choices: append([]*appitem.GiftBoxChoice(nil), box.Choices...),
			GetNum:  box.GetNum,
			IsBound: bag.IsBound,
		}
		h.pendingGiftBoxes[characterID] = pending
	}
	h.pendingGiftBoxesMu.Unlock()

	list := map[string]interface{}{}
	for i, choice := range pending.Choices {
		if choice == nil {
			continue
		}
		list[strconv.Itoa(i)] = map[string]interface{}{
			"ti": choice.TableType, "ii": choice.ID, "n": choice.StackNum, "q": choice.Quality,
		}
	}
	_ = ctx.Connection.SendCallback("itemMultitoSel", map[string]interface{}{
		"packItemList": list, "packGetNum": pending.GetNum,
	}, pending.SlotSID)
}

func (h *Handler) takePending(characterID int64) *pendingGiftBox {
	h.pendingGiftBoxesMu.Lock()
	defer h.pendingGiftBoxesMu.Unlock()
	pending := h.pendingGiftBoxes[characterID]
	delete(h.pendingGiftBoxes, characterID)
	return pending
}

func (h *Handler) keepPending(characterID int64, pending *pendingGiftBox) {
	h.pendingGiftBoxesMu.Lock()
	defer h.pendingGiftBoxesMu.Unlock()
	if current := h.pendingGiftBoxes[characterID]; current == nil || pending.Paid {
		h.pendingGiftBoxes[characterID] = pending
	}
}

func (h *Handler) SelMultiItemByIdx(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 2 {
		return choiceRefused, pkgerrors.ErrInvalidArgs
	}
	picked, ok := parseFlexibleInt64(args[1])
	if !ok {
		return choiceRefused, pkgerrors.ErrInvalidArgs
	}
	characterID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return choiceRefused, pkgerrors.ErrUnauthorized
	}

	pending := h.takePending(characterID)
	if pending == nil {
		return choiceRefused, nil
	}
	if picked < 0 || picked >= int64(len(pending.Choices)) || pending.Choices[picked] == nil {
		h.keepPending(characterID, pending)
		return choiceRefused, nil
	}
	choice := pending.Choices[picked]

	if !h.roomForChoice(ctx, characterID, choice, pending.IsBound) {
		h.keepPending(characterID, pending)
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", noteBagFull)
		return choiceRefused, nil
	}

	var paid *domainitem.Item
	if !pending.Paid {
		if paid = h.payChoiceBag(ctx, characterID, pending); paid == nil {
			return choiceRefused, nil
		}
	}
	if err := h.grantChoice(ctx, characterID, choice, pending.IsBound); err != nil {
		h.logger.Error("Choice bag: reward not given",
			zap.Int64("character_id", characterID), zap.Int("reward_id", choice.ID), zap.Error(err))
		if paid != nil {
			h.returnChoiceBag(ctx, characterID, paid)
		} else {
			h.keepPending(characterID, pending)
		}
		return choiceRefused, nil
	}

	left := make([]*appitem.GiftBoxChoice, len(pending.Choices))
	remaining := 0
	for i, other := range pending.Choices {
		if int64(i) != picked && other != nil {
			left[i] = other
			remaining++
		}
	}
	picks := min(pending.GetNum-1, remaining)
	if picks <= 0 {
		return choiceBagsFinished, nil
	}
	h.keepPending(characterID, &pendingGiftBox{
		ItemID: pending.ItemID, SlotSID: pending.SlotSID, Choices: left,
		GetNum: picks, Paid: true, IsBound: pending.IsBound,
	})
	return picks, nil
}

func (h *Handler) roomForChoice(ctx *rtmp.RPCContext, characterID int64, choice *appitem.GiftBoxChoice, isBound bool) bool {
	if choice.TableType != choiceTablePet {
		return h.itemService.EnsureBagRoom(ctx.Context, characterID, choice.ID, choiceItemType(choice), choice.StackNum, isBound, choice.Quality) == nil
	}
	return h.itemService.GetPetService() != nil
}

func choiceItemType(choice *appitem.GiftBoxChoice) domainitem.ItemType {
	if choice.TableType == choiceTableEquip {
		return domainitem.ItemTypeEquipment
	}
	return domainitem.ItemTypeConsumable
}

func (h *Handler) payChoiceBag(ctx *rtmp.RPCContext, characterID int64, pending *pendingGiftBox) *domainitem.Item {
	bag, err := h.itemService.GetItemByID(ctx.Context, characterID, pending.ItemID)
	if err != nil || bag == nil || bag.SlotType != domainitem.SlotTypeBag {
		return nil
	}
	left, _, err := h.itemService.ConsumeItemStackByID(ctx.Context, characterID, bag.ID, 1)
	if err != nil {
		h.logger.Warn("Choice bag: not consumed", zap.Int64("character_id", characterID), zap.Error(err))
		return nil
	}
	h.sendConsumedItemCallback(ctx, left)
	return left
}

func (h *Handler) returnChoiceBag(ctx *rtmp.RPCContext, characterID int64, bag *domainitem.Item) {
	back, err := h.itemService.AddItemWithBindAndColor(ctx.Context, characterID, bag.TemplateID, bag.ItemType, 1, bag.IsBound, bag.ColorCode)
	if err != nil {
		h.logger.Error("Choice bag: not returned",
			zap.Int64("character_id", characterID), zap.Int("template_id", bag.TemplateID), zap.Error(err))
		return
	}
	_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(back))
}

type exactQualityPets interface {
	ContractPetsWithAwardQuality(ctx context.Context, charID int64, templateIDs []int, quality float64) ([]*domainpet.Pet, error)
}

func (h *Handler) grantChoice(ctx *rtmp.RPCContext, characterID int64, choice *appitem.GiftBoxChoice, isBound bool) error {
	if choice.TableType != choiceTablePet {
		var added *domainitem.Item
		var err error
		if choice.TableType == choiceTableEquip {
			added, err = h.itemService.AddEquipmentOfColor(ctx.Context, characterID, choice.ID, domainitem.ColorFromQuality(choice.Quality), isBound)
		} else {
			added, err = h.itemService.AddItemWithBindAndColor(ctx.Context, characterID, choice.ID, choiceItemType(choice), choice.StackNum, isBound, choice.Quality)
		}
		if err != nil {
			return err
		}
		_ = ctx.Connection.SendCallback("onAddCharactorSlot", h.itemDTO(added))
		return nil
	}

	petCtx := domainpet.FromItem(ctx.Context, isBound)
	var pets []*domainpet.Pet
	var err error
	exact, hasExact := h.itemService.GetPetService().(exactQualityPets)
	if choice.PetQuality > 0 && hasExact {
		pets, err = exact.ContractPetsWithAwardQuality(petCtx, characterID, []int{choice.ID}, choice.PetQuality)
	} else if choice.Quality > 0 {
		pets, err = h.itemService.GetPetService().ContractPetsWithQuality(petCtx, characterID, []int{choice.ID}, choice.Quality)
	} else {
		pets, err = h.itemService.GetPetService().ContractPets(petCtx, characterID, []int{choice.ID})
	}
	if err != nil {
		return err
	}
	if len(pets) == 0 {
		return pkgerrors.ErrSystemError
	}
	_ = ctx.Connection.SendCallback("onAddPet", pets[0].ToDTO())
	return nil
}
