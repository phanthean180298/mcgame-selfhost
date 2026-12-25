// Open-sourced by BaoLT

// What the furnace pays. Table data_tbl_recycling gives the crystals of one unit: type 1
// rows by item and quality, the other rows by balance. The client shows the same sums.
// Many items are stored without a quality (0): then the quality of the template counts.
// Whole stacks are melted, as the panel has no amount for items.
//
// Balances live on the character, so taking them and adding the crystals is one save.
// Every balance is checked before the first one is taken, so a refusal costs nothing.
// Medal experience (type 5) lives in the medal state and is taken first.
package mysteryexchange

import (
	"context"
	"errors"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	recycleItem  = 1
	recycleMedal = 5
)

var (
	errNothingToMelt = errors.New("Hãy chọn vật phẩm cần luyện")
	errNotMeltable   = errors.New("Có vật phẩm không luyện được hoặc không còn trong túi")
	errScoreShort    = errors.New("Số lượng không đủ để luyện")
	errNotReady      = errors.New("Lò luyện chưa sẵn sàng, hãy thử lại sau")
)

var scoreCurrencies = map[int64]int{
	2: domainchar.CurrencyStoneSealPoint, 3: domainchar.CurrencyPvePoint, 4: domainchar.CurrencyElementPoint,
	6: domainchar.CurrencyNpPoint, 7: domainchar.CurrencyWisdomCrystal, 8: domainchar.CurrencyRealSoulStone,
	9: domainchar.CurrencyHeiyaoshiPoint, 10: domainchar.CurrencyWarSprite, 11: domainchar.CurrencyBattleSprite,
	12: domainchar.CurrencyDecoSilver, 13: domainchar.CurrencyYijieElement, 14: domainchar.CurrencyRealSoulCrystal,
	15: domainchar.CurrencyStarPnt, 16: domainchar.CurrencyPetGuardOut, 17: domainchar.CurrencyPetGuardIn,
}

type RecyclingTable interface {
	GetRecyclings() []*models.RecyclingTemplate
	GetItem(id int) *models.ItemTemplateTemplate
}

type MedalExpSpender interface {
	SpendExp(ctx context.Context, charID int64, amount int) (int, error)
}

type meltKey struct{ item, color int }

func (h *Handler) SetRates(table RecyclingTable, medals MedalExpSpender) {
	h.medals = medals
	h.templates = table
	h.itemRates, h.scoreRates = map[meltKey]int{}, map[int64]int{}
	for _, row := range table.GetRecyclings() {
		if int(row.Type) == recycleItem {
			h.itemRates[meltKey{int(row.ItemID), int(row.Color)}] = int(row.Value)
		} else {
			h.scoreRates[int64(row.Type)] = int(row.Value)
		}
	}
}

func (h *Handler) refuse(ctx *rtmp.RPCContext, method string, err error) {
	h.logger.Warn(method+" refused", zap.String("character_id", ctx.CharacterID), zap.Error(err))
	if ctx.Connection != nil && !errors.Is(err, pkgerrors.ErrInvalidInput) {
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", rtmp.PublicMessage(err))
	}
}

func (h *Handler) meltable(inventory []*domainitem.Item, ids []int64) ([]*domainitem.Item, error) {
	owned := make(map[int64]*domainitem.Item, len(inventory))
	for _, it := range inventory {
		if it != nil && (it.SlotType == domainitem.SlotTypeBag || it.SlotType == domainitem.SlotTypePetItemBag) {
			owned[it.ID] = it
		}
	}
	chosen := make([]*domainitem.Item, 0, len(ids))
	for _, id := range ids {
		it := owned[id]
		if it == nil || h.worthOf(it) <= 0 {
			return nil, errNotMeltable
		}
		delete(owned, id)
		chosen = append(chosen, it)
	}
	if len(chosen) == 0 {
		return nil, errNothingToMelt
	}
	return chosen, nil
}

func (h *Handler) worthOf(it *domainitem.Item) int {
	color := it.ColorCode
	if color <= 0 && h.templates != nil {
		if template := h.templates.GetItem(it.TemplateID); template != nil && template.Color > 0 {
			color = int(template.Color)
		}
	}
	return h.itemRates[meltKey{it.TemplateID, color}]
}

func (h *Handler) meltItems(ctx *rtmp.RPCContext, charID int64, items []*domainitem.Item) int {
	crystals := 0
	for _, it := range items {
		count, worth := it.StackCount, h.worthOf(it)
		sid := it.CalculateSID()
		if _, _, err := h.inventory.ConsumeItemStackByID(ctx.Context, charID, it.ID, count); err != nil {
			h.logger.Error("furnace item not taken", zap.Int64("char_id", charID), zap.Int64("item_id", it.ID), zap.Error(err))
			continue
		}
		crystals += count * worth
		if ctx.Connection != nil {
			_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(it.ID), float64(sid))
		}
	}
	return crystals
}

func (h *Handler) meltScores(ctx *rtmp.RPCContext, char *domainchar.Character, entries []scoreEntry) (map[string]interface{}, int, error) {
	wanted, crystals := map[int64]int64{}, 0
	for _, e := range entries {
		if e.count == 0 {
			continue
		}
		wanted[e.scoreType] += e.count
		rate := h.scoreRates[e.scoreType]
		if rate <= 0 || wanted[e.scoreType] > maxScoreCount {
			return nil, 0, errNotMeltable
		}
		crystals += int(e.count) * rate
		if e.scoreType == recycleMedal {
			continue
		}
		if owned, ok := char.GetGameCurrencyTotal(scoreCurrencies[e.scoreType]); !ok || int64(owned) < wanted[e.scoreType] {
			return nil, 0, errScoreShort
		}
	}
	if crystals == 0 {
		return nil, 0, errNothingToMelt
	}
	left := map[string]interface{}{}
	if medalExp := int(wanted[recycleMedal]); medalExp > 0 {
		if h.medals == nil {
			return nil, 0, errNotReady
		}
		rest, err := h.medals.SpendExp(ctx.Context, char.ID, medalExp)
		if err != nil {
			return nil, 0, err
		}
		left["medalExp"] = rest
	}
	for scoreType, count := range wanted {
		if scoreType == recycleMedal {
			continue
		}
		currency := scoreCurrencies[scoreType]
		if err := char.DeductCurrency(currency, int(count)); err != nil {
			return nil, 0, errScoreShort
		}
		total, _ := char.GetGameCurrencyTotal(currency)
		if descriptor, ok := domainchar.GameCurrencyDescriptor(currency); ok {
			left[descriptor.ClientKey] = total
		}
	}
	return left, crystals, nil
}
