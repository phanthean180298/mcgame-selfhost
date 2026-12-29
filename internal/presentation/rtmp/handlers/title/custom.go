// Star Palace title: the player spends star points and picks three words, then wears the title for a month.
// The points are taken together with the new text; when the title cannot be granted both are put back.
package title

import (
	"context"
	"strconv"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	"mcgame-server/internal/presentation/rtmp/utils"
	pkgerrors "mcgame-server/pkg/errors"
)

const noteNoStarPoints = "Điểm thưởng Tinh Cung không đủ"

type CharacterStore interface {
	GetByID(ctx context.Context, characterID int64) (*domainchar.Character, error)
	Update(ctx context.Context, char *domainchar.Character) error
}

func (h *Handler) setCustomTitle(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	charID, err := strconv.ParseInt(ctx.CharacterID, 10, 64)
	if err != nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	var parts [4]int
	if len(args) < len(parts) {
		return nil, pkgerrors.ErrInvalidArgs
	}
	for i := range parts {
		value, ok := parseTitleIDArg(h.logger, "setCustomTitle", ctx.ConnID, args[i:])
		if !ok {
			return nil, pkgerrors.ErrInvalidArgs
		}
		parts[i] = value
	}
	text, ok := domainchar.StarTitleText(int64(parts[1]), int64(parts[2]), int64(parts[3]))
	if !ok || parts[0] != domainchar.StarTitleID {
		return nil, pkgerrors.ErrInvalidArgs
	}
	h.customMu.Lock()
	defer h.customMu.Unlock()
	char, err := h.characters.GetByID(ctx.Context, charID)
	if err != nil {
		return nil, err
	}
	if char.DeductCurrency(domainchar.CurrencyStarPnt, domainchar.StarTitleCost) != nil {
		return nil, ctx.Connection.SendCallback("onMidNote", noteNoStarPoints)
	}
	before := char.StarTitle()
	char.SetStarTitle(text)
	if err := h.characters.Update(ctx.Context, char); err != nil {
		return nil, err
	}
	if err := h.titleService.GrantTitleUntil(ctx.Context, charID, domainchar.StarTitleID, time.Now().AddDate(0, 1, 0)); err != nil {
		char.SetStarTitle(before)
		if refundErr := char.AddCurrency(domainchar.CurrencyStarPnt, domainchar.StarTitleCost); refundErr != nil {
			return nil, refundErr
		}
		if refundErr := h.characters.Update(ctx.Context, char); refundErr != nil {
			return nil, refundErr
		}
		return nil, err
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"starPnt": char.StarPnt})
	if lists, err := h.titleService.GetTitleList(ctx.Context, charID); err == nil {
		special, _ := lists["cts"].(string)
		utils.SendTitleGrantedCallback(ctx.Connection, domainchar.StarTitleID, "", special, true)
	}
	utils.SendTitleIcon(ctx, h.titleService, charID, domainchar.StarTitleID, h.logger)
	if _, err := h.SetActTitle(ctx, []interface{}{float64(domainchar.StarTitleID)}); err != nil {
		return nil, err
	}
	h.sendNumbers(ctx, charID)
	return true, nil
}
