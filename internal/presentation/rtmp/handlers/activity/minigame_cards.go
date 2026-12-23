// Open-sourced by BaoLT

// Crystal card panel. A swap answers only with the cards that changed, because the panel turns over
// every card it receives.
package activity

import (
	"fmt"
	"time"

	appactivity "mcgame-server/internal/application/activity"
	"mcgame-server/internal/application/minigame"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

func (h *Handler) registerCards(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("initCardPlayPanel", h.InitCardPlayPanel)
	dispatcher.Register("startGame", h.StartCardGame)
	dispatcher.Register("changeCard", h.ChangeCard)
	dispatcher.Register("getCardAward", h.GetCardAward)
	dispatcher.Register("addPlayTime", h.AddCardPlayTime)
}

func cardData(cards minigame.Cards, shown func(int) bool) map[string]interface{} {
	data := map[string]interface{}{
		"flag": len(cards.Hand) == 0, "max": cards.Max(), "now": cards.Used,
		"useTime": cards.Used, "changeTime": cards.Swaps,
	}
	for i, card := range cards.Hand {
		if shown(i) {
			data[fmt.Sprintf("s%d", i+1)] = card
		}
	}
	return data
}

func everyCard(int) bool { return true }

func (h *Handler) InitCardPlayPanel(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	character, err := h.gamePlayer(ctx, "InitCardPlayPanel")
	if err != nil {
		return nil, err
	}
	cards, err := h.minigames.Cards(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	return cardData(cards, everyCard), nil
}

func (h *Handler) StartCardGame(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	character, err := h.gamePlayer(ctx, "StartCardGame")
	if err != nil {
		return nil, err
	}
	cards, err := h.minigames.DealCards(ctx.Context, character.ID, character.Level)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	return cardData(cards, everyCard), nil
}

func (h *Handler) ChangeCard(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	character, err := h.gamePlayer(ctx, "ChangeCard")
	if err != nil {
		return nil, err
	}
	var chosen [5]bool
	for i := range chosen {
		if i < len(args) {
			chosen[i], _ = args[i].(bool)
		}
	}
	cards, err := h.minigames.Cards(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	price := cards.SwapPrice()
	err = h.payGame(ctx, character, price, func() error {
		var err error
		cards, err = h.minigames.SwapCards(ctx.Context, character.ID, chosen, price)
		return err
	})
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	return cardData(cards, func(i int) bool { return chosen[i] }), nil
}

func (h *Handler) AddCardPlayTime(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	character, err := h.gamePlayer(ctx, "AddCardPlayTime")
	if err != nil {
		return nil, err
	}
	cards, err := h.minigames.Cards(ctx.Context, character.ID)
	if err != nil {
		return nil, err
	}
	price := cards.PlayPrice()
	err = h.payGame(ctx, character, price, func() error {
		var err error
		cards, err = h.minigames.AddCardPlay(ctx.Context, character.ID, character.CurrentPMLevel(time.Now()), price)
		return err
	})
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return 0, nil
	}
	return cards.Max(), nil
}

func (h *Handler) GetCardAward(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	character, err := h.gamePlayer(ctx, "GetCardAward")
	if err != nil {
		return nil, err
	}
	points, err := h.minigames.TakeCards(ctx.Context, character.ID, character.Level)
	if err != nil {
		h.refuseGame(ctx, character.ID, err)
		return nil, nil
	}
	character.SoulPoints += int64(points)
	if err := h.characterRepo.Update(ctx.Context, character); err != nil {
		h.logger.Error("card crystals not given", zap.Int64("character_id", character.ID), zap.Int("points", points), zap.Error(err))
		return nil, err
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"soulPnt": character.SoulPoints})
	ctx.RecordDaily(appactivity.DiaryCards)
	return map[string]interface{}{"point": points}, nil
}
