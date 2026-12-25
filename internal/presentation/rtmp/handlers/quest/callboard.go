// Open-sourced by BaoLT

// The bounty board of the client: initCB, initCBByItem, takeCBQuest. The places keep their numbers,
// a taken one is null. A refusal carries t (1: no refreshes left today, 2: no banner) and info.
package quest

import (
	"errors"
	"strconv"

	appquest "mcgame-server/internal/application/quest"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	questCanTake  = 102
	refusedLimit  = 1
	refusedBanner = 2
)

func (h *Handler) TakeCBQuest(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	place, err := parseIntArg(args[0])
	if err != nil {
		return nil, pkgerrors.ErrInvalidArgs
	}
	qp, err := h.questService.TakeBounty(ctx.Context, characterID, place, h.getDefaultObjectives)
	if err != nil {
		h.logger.Warn("Bounty not taken", zap.Int64("character_id", characterID), zap.Int("place", place), zap.Error(err))
		return map[string]interface{}{"f": false, "info": bountyWords(err)}, nil
	}
	h.sendAddQuestCallback(ctx, characterID, qp)
	return map[string]interface{}{"f": true, "i": place}, nil
}

func (h *Handler) InitCB(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	lines, err := h.questService.Bounties(ctx.Context, characterID)
	if err != nil {
		h.logger.Error("Bounty board not loaded", zap.Int64("character_id", characterID), zap.Error(err))
		return map[string]interface{}{"f": false, "info": bountyWords(err)}, nil
	}
	return boardAnswer(lines), nil
}

func (h *Handler) InitCBByItem(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	banner, err := parseIntArg(args[0])
	if err != nil {
		return nil, err
	}
	used, lines, err := h.questService.RefreshBounties(ctx.Context, characterID, banner)
	if used != nil {
		place := float64(used.CalculateSID())
		if used.StackCount <= 0 {
			ctx.Connection.SendCallback("onDelCharactorSlot", float64(used.ID), place)
		} else {
			ctx.Connection.SendCallback("onUpChaSlotStackNum", float64(used.ID), float64(used.StackCount), place)
		}
	}
	if err != nil {
		h.logger.Warn("Bounty board not refreshed", zap.Int64("character_id", characterID), zap.Int("banner", banner), zap.Error(err))
		answer := map[string]interface{}{"f": false, "info": bountyWords(err)}
		switch {
		case errors.Is(err, appquest.ErrBountyLimit):
			answer["t"] = refusedLimit
		case errors.Is(err, appquest.ErrBountyBanner), errors.Is(err, pkgerrors.ErrNotFound):
			answer["t"] = refusedBanner
		}
		return answer, nil
	}
	return boardAnswer(lines), nil
}

func boardAnswer(lines []*appquest.BountyLine) map[string]interface{} {
	data := make([]interface{}, len(lines))
	for place, line := range lines {
		if line == nil {
			continue
		}
		data[place] = map[string]interface{}{
			"id": int(line.Quest.ID), "qid": strconv.FormatInt(line.Quest.ID, 10), "state": questCanTake,
			"sIndex": place, "c": line.Color, "data": line.Quest.ToDTO(),
		}
	}
	return map[string]interface{}{"f": true, "n": len(lines), "data": data}
}

func bountyWords(err error) string {
	for _, known := range []error{appquest.ErrBountyLimit, appquest.ErrBountyBanner, appquest.ErrBountyGone, appquest.ErrBountyFull} {
		if errors.Is(err, known) {
			return known.Error()
		}
	}
	return "chưa làm được, hãy thử lại sau"
}
