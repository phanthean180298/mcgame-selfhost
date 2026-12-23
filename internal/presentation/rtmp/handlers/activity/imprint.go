// Open-sourced by BaoLT

// Imprint book panel (activity 82): opening pages, raising them and buying powder. The original asks
// for shop currency bought with money; here it is charged as gold at the client's own rate of 1 to 10.
// The three fashion items must be in the bag and stay there.
package activity

import (
	"errors"
	"strconv"

	"mcgame-server/internal/application/imprint"
	appitem "mcgame-server/internal/application/item"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	rtmputils "mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const equipmentTable = 19

var errImprintSet = errors.New("the fashion set of the page is not in the bag")

func (h *Handler) SetImprints(service *imprint.Service) {
	h.imprints = service
}

func (h *Handler) registerImprint(dispatcher *rtmp.RPCDispatcher) {
	for method, play := range map[string]fairPlay{
		"getMYTCDataView": h.showImprints,
		"activeMYTCItem":  h.openImprint,
		"updateMYTCItem":  h.raiseImprint,
		"buyMYyanliao":    h.buyImprintPowder,
	} {
		dispatcher.Register(method, h.fairHandler(method, play))
	}
}

func (h *Handler) refuseImprint(ctx *rtmp.RPCContext, characterID int64, err error) (interface{}, error) {
	messages := map[error]string{
		imprint.ErrOpen:                "Trang này đã được kích hoạt",
		imprint.ErrClosed:              "Trang này chưa được kích hoạt",
		imprint.ErrMax:                 "Đã đạt cấp cao nhất",
		imprint.ErrSoldOut:             "Hôm nay đã hết lượt mua",
		errImprintSet:                  "Vui lòng bảo đảm trong túi có đủ 3 loại thời trang",
		errMazeGold:                    "Không đủ vàng",
		pkgerrors.ErrInsufficientFunds: "Không đủ Ma Ấn Phẩm",
	}
	message := "Thao tác chưa thành công, hãy thử lại"
	for known, text := range messages {
		if errors.Is(err, known) {
			message = text
		}
	}
	h.logger.Warn("imprint book request refused", zap.Int64("character_id", characterID), zap.Error(err))
	return nil, ctx.Connection.SendCallback("onSystemSay", message)
}

func (h *Handler) sendImprints(ctx *rtmp.RPCContext, book imprint.Book) (interface{}, error) {
	pages := map[string]interface{}{}
	for page, level := range book.Pages {
		pages[strconv.Itoa(page)] = level
	}
	return nil, ctx.Connection.SendCallback("onMYTCData", map[string]interface{}{
		"tc": pages, "lt": book.Left(1), "lt2": book.Left(2), "lt3": book.Left(3), "lt4": book.Left(4), "ymd": book.Day,
	})
}

func (h *Handler) showImprints(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	book, err := h.imprints.Book(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	return h.sendImprints(ctx, book)
}

func (h *Handler) ownsImprintSet(ctx *rtmp.RPCContext, characterID int64, page int) error {
	set, err := h.imprints.Set(page)
	if err != nil {
		return err
	}
	for _, templateID := range set {
		count, err := h.itemService.CountCarriedItemsByTemplate(ctx.Context, characterID, templateID, equipmentTable, -1)
		if err != nil {
			return err
		}
		if count == 0 {
			return errImprintSet
		}
	}
	return nil
}

func (h *Handler) openImprint(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	page, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	if err := h.ownsImprintSet(ctx, character.ID, page[0]); err != nil {
		return h.refuseImprint(ctx, character.ID, err)
	}
	book := imprint.Book{}
	err = h.payGame(ctx, character, imprint.OpenGold, func() (err error) {
		book, err = h.imprints.Open(ctx.Context, character.ID, page[0])
		return err
	})
	if err != nil {
		return h.refuseImprint(ctx, character.ID, err)
	}
	rtmputils.SendStatRefreshUPP(ctx, h.itemService, character)
	return h.sendImprints(ctx, book)
}

func (h *Handler) raiseImprint(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	page, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	level, cost, err := h.imprints.LevelCost(ctx.Context, character.ID, page[0])
	if err != nil {
		return h.refuseImprint(ctx, character.ID, err)
	}
	spent, err := h.itemService.ConsumeCarriedItemsByTemplateID(ctx.Context, character.ID, imprint.PowderItemID, cost)
	if err != nil {
		return h.refuseImprint(ctx, character.ID, err)
	}
	h.sendSpentItems(ctx, spent)
	book, err := h.imprints.LevelUp(ctx.Context, character.ID, page[0], level)
	if err != nil {
		h.giveGameItem(ctx, character.ID, imprint.PowderItemID, cost)
		return h.refuseImprint(ctx, character.ID, err)
	}
	rtmputils.SendStatRefreshUPP(ctx, h.itemService, character)
	return h.sendImprints(ctx, book)
}

func (h *Handler) sendSpentItems(ctx *rtmp.RPCContext, spent []appitem.InventoryChange) {
	for _, change := range spent {
		if change.Deleted {
			_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(change.Item.ID), float64(change.Item.CalculateSID()))
			continue
		}
		_ = ctx.Connection.SendCallback("onUpChaSlotStackNum", float64(change.Item.ID), float64(change.Item.StackCount), float64(change.Item.CalculateSID()))
	}
}

func (h *Handler) buyImprintPowder(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 2)
	if err != nil {
		return nil, err
	}
	pack, ok := imprint.PackOf(numbers[1])
	if !ok {
		return nil, pkgerrors.ErrInvalidInput
	}
	book := imprint.Book{}
	pay := h.payGame
	if pack.Bound {
		pay = h.payGameBound
	}
	err = pay(ctx, character, pack.Price, func() (err error) {
		if book, err = h.imprints.Buy(ctx.Context, character.ID, numbers[1]); err != nil {
			return err
		}
		return h.grantGameItem(ctx, character.ID, imprint.PowderItemID, pack.Count)
	})
	if err != nil {
		return h.refuseImprint(ctx, character.ID, err)
	}
	return h.sendImprints(ctx, book)
}
