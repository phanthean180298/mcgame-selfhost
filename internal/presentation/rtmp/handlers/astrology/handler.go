// Open-sourced by BaoLT

// Astrology RPC handlers for the 12-cung zodiac pick panel.
// Registers getAstrologicData, refreshStars, pickStar.
// Outbound callbacks: onGetAstrologicData, onAstrologicStarsRefresh, onPickStar, onAddMoney.
//
// Wire shapes (catalog_in.md):
//
//	onGetAstrologicData:      [{award, award_record, buyPickCount, formula, pickCount, refreshCount, starsNow, starsToPick}]
//	onAstrologicStarsRefresh: [refreshTimes, [sid, sid, sid]]
//	onPickStar:               [{buyTimes, leftTimes, newStars, refreshTimes, result, sid}]
//
// award_record: always [] — no backing store for formula claim history (OQ: astrology-award-record).
// See docs/memory/astrology-system.md for open questions.
package astrology

import (
	"errors"
	"strconv"

	appactivity "mcgame-server/internal/application/activity"
	appastrology "mcgame-server/internal/application/astrology"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type Handler struct {
	service *appastrology.Service
	logger  *zap.Logger
}

func NewHandler(service *appastrology.Service, logger *zap.Logger) *Handler {
	if logger == nil {
		logger = zap.NewNop()
	}
	return &Handler{service: service, logger: logger}
}

func (h *Handler) RegisterHandlers(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("getAstrologicData", h.GetAstrologicData)
	dispatcher.Register("refreshStars", h.RefreshStars)
	dispatcher.Register("pickStar", h.PickStar)
	dispatcher.Register("lookFormula", h.LookFormula)
}

func (h *Handler) GetAstrologicData(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := parseCharID(ctx)
	if !ok {
		return nil, pkgerrors.ErrUnauthorized
	}
	state, err := h.service.Open(ctx.Context, charID)
	if err != nil {
		return nil, err
	}
	return nil, ctx.Connection.SendCallback("onGetAstrologicData", panelPayload(state))
}

func (h *Handler) refused(ctx *rtmp.RPCContext, err error) error {
	note := ""
	switch {
	case errors.Is(err, appastrology.ErrNotEnoughGold):
		note = "Không đủ vàng!"
	case errors.Is(err, appastrology.ErrInvalidPickIndex):
		note = "Vui lòng chọn nguyên tố đang sáng."
	case errors.Is(err, appastrology.ErrLevelTooLow):
		note = "Cần đạt cấp 70."
	case errors.Is(err, appastrology.ErrFormulaShown):
		note = "Công thức này đã được mở."
	default:
		return err
	}
	return ctx.Connection.SendCallback("onMidNote", note)
}

func (h *Handler) sendGold(ctx *rtmp.RPCContext, result *appastrology.Result) error {
	if !result.Paid {
		return nil
	}
	return ctx.Connection.SendCallback("onUPP", map[string]interface{}{"gold": result.Char.Gold})
}

func (h *Handler) RefreshStars(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := parseCharID(ctx)
	if !ok {
		return nil, pkgerrors.ErrUnauthorized
	}
	result, err := h.service.RefreshStars(ctx.Context, charID)
	if err != nil {
		return nil, h.refused(ctx, err)
	}
	if err := h.sendGold(ctx, result); err != nil {
		return nil, err
	}
	return nil, ctx.Connection.SendCallback("onAstrologicStarsRefresh", float64(result.State.FreeRefreshes()), intsToInterface(result.State.StarsToPick))
}

func (h *Handler) PickStar(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := parseCharID(ctx)
	if !ok {
		return nil, pkgerrors.ErrUnauthorized
	}
	if len(args) < 1 {
		return nil, nil
	}
	sid, _ := parseIntArg(args[0])
	result, err := h.service.PickStar(ctx.Context, charID, sid)
	if err != nil {
		return nil, h.refused(ctx, err)
	}
	ctx.RecordDaily(appactivity.DiaryEnergy)
	if err := h.sendGold(ctx, result); err != nil {
		return nil, err
	}
	if err := ctx.Connection.SendCallback("onAddMoney", float64(charID), "npPnt", float64(result.Points), float64(result.Char.NpPoint)); err != nil {
		return nil, err
	}
	return nil, ctx.Connection.SendCallback("onPickStar", pickPayload(sid, result))
}

func (h *Handler) LookFormula(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, ok := parseCharID(ctx)
	if !ok {
		return nil, pkgerrors.ErrUnauthorized
	}
	if len(args) < 1 {
		return nil, nil
	}
	fid, valid := parseIntArg(args[0])
	if !valid {
		return nil, nil
	}
	result, err := h.service.LookFormula(ctx.Context, charID, fid)
	if err != nil {
		return nil, h.refused(ctx, err)
	}
	return map[string]interface{}{"id": fid, "formula": intsToInterface(result.Formula)}, h.sendGold(ctx, result)
}

func panelPayload(state *appastrology.AstrologicState) map[string]interface{} {
	formulas := make([]interface{}, len(state.Formulas))
	for fid := range formulas {
		if shown := state.ShownFormula(fid); shown != nil {
			formulas[fid] = intsToInterface(shown)
		}
	}
	return map[string]interface{}{
		"award":        intsToInterface(appastrology.FormulaAwards()),
		"award_record": []interface{}{},
		"buyPickCount": float64(state.BuyPickCount),
		"formula":      formulas,
		"pickCount":    float64(state.FreePicks()),
		"refreshCount": float64(state.FreeRefreshes()),
		"starsNow":     intsToInterface(state.StarsCollected),
		"starsToPick":  intsToInterface(state.StarsToPick),
	}
}

func pickPayload(sid int, result *appastrology.Result) map[string]interface{} {
	payload := map[string]interface{}{
		"buyTimes":     float64(result.State.BuyPickCount),
		"leftTimes":    float64(result.State.FreePicks()),
		"newStars":     intsToInterface(result.State.StarsToPick),
		"refreshTimes": float64(result.State.FreeRefreshes()),
		"sid":          float64(sid),
	}
	if award := result.Award; award != nil {
		payload["result"] = map[string]interface{}{
			"aid":     float64(award.Aid),
			"fid":     float64(award.Fid),
			"formula": intsToInterface(award.Formula),
			"mult":    float64(award.Mult),
			"stars":   intsToInterface(award.Stars),
		}
	}
	return payload
}

func intsToInterface(vals []int) []interface{} {
	out := make([]interface{}, len(vals))
	for i, v := range vals {
		out[i] = float64(v)
	}
	return out
}

func parseCharID(ctx *rtmp.RPCContext) (int64, bool) {
	if ctx == nil || ctx.CharacterID == "" {
		return 0, false
	}
	id, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return 0, false
	}
	return id, true
}

func parseIntArg(v interface{}) (int, bool) {
	switch x := v.(type) {
	case float64:
		return int(x), true
	case int:
		return x, true
	case int64:
		return int(x), true
	}
	return 0, false
}
