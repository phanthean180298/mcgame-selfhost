// Open-sourced by BaoLT

// Shared parts of the daily small games: who is playing, paying with gold, refusals and rewards.
// Gold is taken before the change and given back when the change is refused.
package activity

import (
	"context"
	"errors"
	"math"

	"mcgame-server/internal/application/minigame"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type gamePets interface {
	GetActivePetForRecovery(ctx context.Context, charID int64) (*domainpet.Pet, error)
	GainExperience(ctx context.Context, charID, petID, amount int64) (*domainpet.Pet, bool, error)
}

func (h *Handler) SetMinigames(service *minigame.Service, pets gamePets) {
	h.minigames, h.gamePets = service, pets
}

func (h *Handler) registerMinigames(dispatcher *rtmp.RPCDispatcher) {
	h.registerFestival(dispatcher)
	h.registerCards(dispatcher)
	h.registerFair(dispatcher)
}

func (h *Handler) gamePlayer(ctx *rtmp.RPCContext, method string) (*domainchar.Character, error) {
	_, characterID, err := h.characterID(ctx, method)
	if err != nil {
		return nil, err
	}
	if h.minigames == nil || ctx.Connection == nil || h.characterRepo == nil {
		return nil, pkgerrors.ErrSystemError
	}
	return h.characterRepo.FindByID(ctx.Context, characterID)
}

func (h *Handler) refuseGame(ctx *rtmp.RPCContext, characterID int64, err error) {
	messages := map[error]string{
		minigame.ErrNoPlays:   "Hôm nay đã hết lượt chơi",
		minigame.ErrTopPlays:  "Số lượt mua hôm nay đã đạt giới hạn",
		minigame.ErrUnclaimed: "Hãy nhận thưởng của lượt trước",
		minigame.ErrNoAward:   "Không có phần thưởng để nhận",
		minigame.ErrLevel:     "Cấp độ không đủ",
		minigame.ErrMove:      "Không thể thực hiện bước này",
		minigame.ErrFinished:  "Trò chơi đã kết thúc!",
		errMazeGold:           "Không đủ vàng",
	}
	message := "Thao tác chưa thành công, hãy thử lại"
	for known, text := range messages {
		if errors.Is(err, known) {
			message = text
		}
	}
	h.logger.Warn("small game request refused", zap.Int64("character_id", characterID), zap.Error(err))
	_ = ctx.Connection.SendCallback("onSystemSay", message)
}

func (h *Handler) payGame(ctx *rtmp.RPCContext, character *domainchar.Character, gold int, change func() error) error {
	if gold == 0 {
		return change()
	}
	price := int64(gold)
	if character.Gold < price {
		return errMazeGold
	}
	character.Gold -= price
	if err := h.characterRepo.Update(ctx.Context, character); err != nil {
		character.Gold += price
		return err
	}
	err := change()
	if err != nil {
		character.Gold += price
		if refundErr := h.characterRepo.Update(ctx.Context, character); refundErr != nil {
			h.logger.Error("small game gold not given back", zap.Int64("character_id", character.ID), zap.Int64("gold", price), zap.Error(refundErr))
		}
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"gold": character.Gold})
	return err
}

func (h *Handler) giveGamePetExp(ctx *rtmp.RPCContext, characterID int64, rate float64) {
	if h.gamePets == nil {
		return
	}
	pet, err := h.gamePets.GetActivePetForRecovery(ctx.Context, characterID)
	if err != nil || pet == nil {
		return
	}
	amount := int64(math.Floor(float64(baseExp(pet.Level)) * rate))
	updated, leveled, err := h.gamePets.GainExperience(ctx.Context, characterID, pet.ID, amount)
	if err != nil {
		h.logger.Error("small game pet experience not given", zap.Int64("character_id", characterID), zap.Int64("exp", amount), zap.Error(err))
		return
	}
	h.sendOfflinePetRefresh(ctx, updated, leveled)
}

func (h *Handler) giveGameItem(ctx *rtmp.RPCContext, characterID int64, itemID, count int) {
	added, err := h.itemService.AddItemWithBind(ctx.Context, characterID, itemID, domainitem.ItemTypeConsumable, count, true)
	if err != nil {
		h.logger.Error("small game reward not given", zap.Int64("character_id", characterID), zap.Int("item_id", itemID), zap.Int("count", count), zap.Error(err))
		_ = ctx.Connection.SendCallback("onSystemSay", "Túi đồ đã đầy, không nhận được vật phẩm")
		return
	}
	h.sendPMGrantedItemCallbacks(ctx, characterID, added, "")
}
