// Open-sourced by BaoLT

// What the player sees after a change in the treasure panel: the reason of a refusal,
// the spent materials, the new bag, book, skill and tries, and the new stats.
package mysterytreasure

import (
	"strconv"

	appmystre "mcgame-server/internal/application/mysterytreasure"
	appstat "mcgame-server/internal/application/statfeature"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/presentation/rtmp/utils"

	"go.uber.org/zap"
)

const (
	treasureTable = 123
	propHP        = 1
	propAttack    = 4
	propMagic     = 5
	propSpeed     = 11
)

var totalKeys = map[int]string{propHP: "hp", propAttack: "attack", propMagic: "mAttack", propSpeed: "speed"}

type TreasureTemplates interface {
	MysGetMystre(id int) *models.MystreTemplate
}

func (h *Handler) SetStatSources(templates TreasureTemplates, stats utils.StatRefreshService) {
	h.templates, h.stats = templates, stats
}

func (h *Handler) refuse(ctx *rtmp.RPCContext, method string, charID int64, err error) (interface{}, error) {
	h.logger.Warn(method+" refused", zap.Int64("char_id", charID), zap.Error(err))
	if ctx.Connection != nil {
		_ = ctx.Connection.SendCallback("onSystemMidMsgOrNote", rtmp.PublicMessage(err))
	}
	return nil, nil
}

func makeDataWire(st *appmystre.MysteryTreasureState) map[string]interface{} {
	learned := make(map[string]interface{}, len(st.LearnedRec))
	for id, value := range st.LearnedRec {
		learned[id] = float64(value)
	}
	return map[string]interface{}{
		"learnedRec": learned,
		"skiLvl":     float64(st.SkilLvl),
		"skiPt":      float64(st.SkiPt),
	}
}

func (h *Handler) bookSums(ctx *rtmp.RPCContext, charID int64, kind int) map[int]int {
	st, err := h.mysService.Load(ctx.Context, charID)
	if err != nil || h.templates == nil {
		return map[int]int{}
	}
	books := make([]map[string]interface{}, 0, len(st.MysBook))
	for key, raw := range appmystre.MysBookToWire(st.MysBook) {
		if kind > 0 && key != strconv.Itoa(kind) {
			continue
		}
		if book, ok := raw.(map[string]interface{}); ok {
			books = append(books, book)
		}
	}
	return appstat.MysteryBookSums(h.templates, books...)
}

func (h *Handler) bookBuffs(ctx *rtmp.RPCContext, charID int64, kind int) map[string]interface{} {
	buffs := map[string]interface{}{}
	for prop, value := range h.bookSums(ctx, charID, kind) {
		buffs[strconv.Itoa(prop)] = map[string]interface{}{"t": float64(prop), "propVal": float64(value)}
	}
	return buffs
}

func (h *Handler) bookTotals(ctx *rtmp.RPCContext, charID int64) map[string]interface{} {
	totals := map[string]interface{}{}
	for prop, value := range h.bookSums(ctx, charID, 0) {
		if key := totalKeys[prop]; key != "" {
			totals[key] = float64(value)
		}
	}
	return totals
}

func (h *Handler) pushCraft(ctx *rtmp.RPCContext, charID int64, res *appmystre.MakeResult) {
	if ctx.Connection == nil || res == nil || res.State == nil {
		return
	}
	send := func(method string, args ...interface{}) {
		if err := ctx.Connection.SendCallback(method, args...); err != nil {
			h.logger.Warn(method+" not sent", zap.Int64("char_id", charID), zap.Error(err))
		}
	}
	for _, spent := range res.Spent {
		if spent.Item == nil {
			continue
		}
		if spent.Gone {
			send("onDelCharactorSlot", float64(spent.Item.ID), float64(spent.Item.CalculateSID()))
		} else {
			send("onAddCharactorSlot", spent.Item.ToDTO())
		}
	}
	SendUpdateMysTreBag(ctx.Connection, res.State.Bag, h.logger)
	send("updateMysTreMakeData", makeDataWire(res.State))
	send("updateMysTreMakeTimes", res.MakeLeft)
	if !res.BookFirst {
		return
	}
	send("onActiveMysBookInfo", map[string]interface{}{"t": treasureTable, "id": res.MysID})
	send("updateMysTreBook", appmystre.MysBookToWire(res.State.MysBook))
	if h.stats == nil || h.chars == nil {
		return
	}
	if char, err := h.chars.GetByID(ctx.Context, charID); err == nil && char != nil {
		utils.SendInitViewProp(ctx, h.stats, char)
	}
}
