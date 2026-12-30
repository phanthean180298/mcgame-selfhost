// Calls of our own web client, not of the original: "petPlaces" tells how many places are open, how many there can be,
// how many books lie in the bag and what a missing book costs. "openPetPlaces" (from, to, books, cost, "goldBind" or "gold")
// opens the places up to the one the player pressed, for exactly what the question showed. The news are those of the original.
package pet

import (
	"errors"
	"math"

	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	purseBound = "goldBind"
	purseFree  = "gold"
)

func (h *Handler) PetPlaces(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	numbers, err := h.petService.PetPlaces(ctx.Context, characterID)
	if err != nil {
		return rtmp.ErrorToResponse(err), nil
	}
	return map[string]interface{}{"open": numbers.Open, "most": numbers.Most, "books": numbers.Books, "price": numbers.Price}, nil
}

func (h *Handler) OpenPetPlaces(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	numbers, purse, err := placeArgs(args)
	if err != nil {
		return nil, err
	}
	from, to, books, cost := numbers[0], numbers[1], numbers[2], numbers[3]
	opened, err := h.petService.OpenPetPlaces(ctx.Context, characterID, from, to, books, int64(cost), purse == purseFree)
	if err != nil {
		h.logger.Info("Pet places not opened", zap.Int64("character_id", characterID), zap.Error(err))
		return rtmp.ErrorToResponse(wordsForPlaces(err)), nil
	}
	for _, pile := range opened.Piles {
		if pile.Left > 0 {
			_ = ctx.Connection.SendCallback("onUpChaSlotStackNum", float64(pile.ID), float64(pile.Left), float64(pile.SID))
		} else {
			_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(pile.ID), float64(pile.SID))
		}
	}
	if cost > 0 {
		_ = ctx.Connection.SendCallback("onMinusMoney", float64(characterID), purse, float64(cost), float64(opened.Gold))
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"petMaxNum": opened.Places})
	return map[string]interface{}{"success": true, "ps": opened.Places}, nil
}

func placeArgs(args []interface{}) ([4]int, string, error) {
	var numbers [4]int
	if err := requireArgs(args, 5); err != nil {
		return numbers, "", err
	}
	for at := range numbers {
		value, ok := args[at].(float64)
		if !ok || value != math.Trunc(value) || value < 0 || value > math.MaxInt32 {
			return numbers, "", pkgerrors.ErrInvalidArgs
		}
		numbers[at] = int(value)
	}
	purse, _ := args[4].(string)
	if purse != purseBound && purse != purseFree {
		return numbers, "", pkgerrors.ErrInvalidArgs
	}
	return numbers, purse, nil
}

func wordsForPlaces(err error) error {
	switch {
	case errors.Is(err, grant.ErrPlacesChanged):
		return errors.New("Số ô, số sách hoặc giá vừa thay đổi, hãy bấm lại vào ô. Chưa trừ gì cả.")
	case errors.Is(err, grant.ErrTooPoor):
		return errors.New("Không đủ tiền để mở ô pet.")
	default:
		return err
	}
}
