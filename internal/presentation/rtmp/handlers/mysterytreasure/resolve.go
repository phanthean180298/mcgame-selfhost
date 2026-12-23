// Open-sourced by BaoLT

// mysTreObjResolve: breaks the selected treasures into Bí Ngân (decoSilver). The panel
// shows mysSil of each treasure times its count, so that is what is paid. The bag is
// saved first and the silver after it: a crash can lose the treasures, never pay twice.
package mysterytreasure

import (
	"errors"
	"fmt"

	appmystre "mcgame-server/internal/application/mysterytreasure"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const maxResolveDictSize = 200

var errNotOwned = errors.New("Mật Bảo trong túi đã thay đổi, hãy mở lại bảng")

type resolveEntry struct {
	slot    int
	slotKey string
	mid     int
	num     int
}

func (h *Handler) ObjResolve(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	h.logger.Info("mysTreObjResolve called",
		zap.Uint32("conn_id", ctx.ConnID),
		zap.String("character_id", ctx.CharacterID))

	if ctx.CharacterID == "" {
		return nil, pkgerrors.ErrUnauthorized
	}

	charID, ok := charIDFromCtx(ctx)
	if !ok {
		return nil, pkgerrors.ErrUnauthorized
	}

	if len(args) < 1 {
		h.logger.Warn("mysTreObjResolve: missing mysItemDic arg",
			zap.Int64("char_id", charID))
		return nil, pkgerrors.ErrInvalidArgs
	}

	rawDict, ok := args[0].(map[string]interface{})
	if !ok {
		h.logger.Warn("mysTreObjResolve: mysItemDic is not an object",
			zap.Int64("char_id", charID))
		return nil, pkgerrors.ErrInvalidArgs
	}

	if len(rawDict) > maxResolveDictSize {
		h.logger.Warn("mysTreObjResolve: mysItemDic exceeds max size",
			zap.Int64("char_id", charID),
			zap.Int("size", len(rawDict)))
		return nil, pkgerrors.ErrInvalidArgs
	}

	entries, err := h.parseAndValidateDict(rawDict, charID)
	if err != nil {
		return nil, pkgerrors.ErrInvalidArgs
	}

	if len(entries) == 0 {
		h.logger.Info("mysTreObjResolve: empty valid entry list, no-op",
			zap.Int64("char_id", charID))
		return nil, nil
	}

	if h.chars == nil || h.templates == nil {
		return nil, pkgerrors.ErrSystemError
	}
	silver := 0
	st, err := h.mysService.Update(ctx.Context, charID, func(st *appmystre.MysteryTreasureState) error {
		if err := h.validateOwnership(st, entries); err != nil {
			h.logger.Warn("mysTreObjResolve: not owned", zap.Int64("char_id", charID), zap.Error(err))
			return errNotOwned
		}
		for _, e := range entries {
			if row := h.templates.MysGetMystre(e.mid); row != nil {
				silver += int(row.MysSil) * e.num
			}
		}
		consumeItems(st, entries)
		return nil
	})
	if err != nil {
		return h.refuse(ctx, "mysTreObjResolve", charID, err)
	}

	char, err := h.chars.GetByID(ctx.Context, charID)
	if err == nil && char != nil {
		if err = char.AddCurrency(domainchar.CurrencyDecoSilver, silver); err == nil {
			err = h.chars.Save(ctx.Context, char)
		}
	}
	if err != nil || char == nil {
		h.logger.Error("mysTreObjResolve: silver not paid", zap.Int64("char_id", charID), zap.Int("silver", silver), zap.Error(err))
		return nil, pkgerrors.ErrSystemError
	}

	if ctx.Connection != nil {
		_ = ctx.Connection.SendCallback("onAddMoney", float64(charID), "decoSilver", float64(silver), float64(char.DecoSilver))
		SendUpdateMysTreBag(ctx.Connection, st.Bag, h.logger)
	}
	h.logger.Info("mysTreObjResolve: success", zap.Int64("char_id", charID), zap.Int("silver", silver))
	return nil, nil
}

func (h *Handler) parseAndValidateDict(rawDict map[string]interface{}, charID int64) ([]resolveEntry, error) {
	entries := make([]resolveEntry, 0, len(rawDict))
	for slotStr, rawVal := range rawDict {
		slotInt, err := parseIntFromInterface(slotStr)
		if err != nil || slotInt < 0 {
			h.logger.Warn("mysTreObjResolve: invalid slot key",
				zap.Int64("char_id", charID),
				zap.String("slot", slotStr))
			return nil, fmt.Errorf("invalid slot key %q", slotStr)
		}

		entry, ok := rawVal.(map[string]interface{})
		if !ok {
			h.logger.Warn("mysTreObjResolve: slot entry is not an object",
				zap.Int64("char_id", charID),
				zap.String("slot", slotStr))
			return nil, fmt.Errorf("slot %q value is not an object", slotStr)
		}

		mid, midOk := parseIntVal(entry["mid"])
		num, numOk := parseIntVal(entry["num"])
		if !midOk || !numOk {
			h.logger.Warn("mysTreObjResolve: non-integer mid/num",
				zap.Int64("char_id", charID),
				zap.String("slot", slotStr))
			return nil, fmt.Errorf("slot %q: non-integer mid or num", slotStr)
		}
		if mid <= 0 || num <= 0 {
			h.logger.Warn("mysTreObjResolve: non-positive mid/num",
				zap.Int64("char_id", charID),
				zap.String("slot", slotStr),
				zap.Int("mid", mid),
				zap.Int("num", num))
			return nil, fmt.Errorf("slot %q: mid=%d num=%d must be positive", slotStr, mid, num)
		}
		entries = append(entries, resolveEntry{slot: slotInt, slotKey: slotStr, mid: mid, num: num})
	}
	return entries, nil
}

func (h *Handler) validateOwnership(st *appmystre.MysteryTreasureState, entries []resolveEntry) error {
	for _, e := range entries {
		bagSlot, exists := st.Bag[e.slotKey]
		if !exists {
			return fmt.Errorf("slot %d not found in bag", e.slot)
		}
		if bagSlot.Mid != e.mid {
			return fmt.Errorf("slot %d: mid mismatch (bag=%d req=%d)", e.slot, bagSlot.Mid, e.mid)
		}
		if bagSlot.Num < e.num {
			return fmt.Errorf("slot %d: insufficient quantity (have=%d want=%d)", e.slot, bagSlot.Num, e.num)
		}
	}
	return nil
}

func consumeItems(st *appmystre.MysteryTreasureState, entries []resolveEntry) {
	for _, e := range entries {
		bagSlot := st.Bag[e.slotKey]
		bagSlot.Num -= e.num
		if bagSlot.Num <= 0 {
			delete(st.Bag, e.slotKey)
		} else {
			st.Bag[e.slotKey] = bagSlot
		}
	}
}

func parseIntFromInterface(s string) (int, error) {
	n := 0
	if len(s) == 0 {
		return 0, fmt.Errorf("empty string")
	}
	if len(s) > 10 {
		return 0, fmt.Errorf("slot key too long")
	}
	for _, c := range s {
		if c < '0' || c > '9' {
			return 0, fmt.Errorf("non-digit character %q", c)
		}
		n = n*10 + int(c-'0')
	}
	return n, nil
}

func parseIntVal(v interface{}) (int, bool) {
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
