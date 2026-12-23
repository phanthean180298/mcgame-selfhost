// Open-sourced by BaoLT

// Training rooms panel of the phantom tower. The pay per ten minutes is not in the client, so the shares
// here are set by the server: a part of the level's base experience, more for higher tiers, and a chance
// of Hắc Diệu essence. Honor is taken before a seat is given and returned when the seat is refused.
package activity

import (
	"math/rand/v2"
	"strconv"
	"strings"
	"time"

	appactivity "mcgame-server/internal/application/activity"
	"mcgame-server/internal/application/tower"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	towerPublicExp      = 0.02
	towerAdvancedExp    = 0.06
	towerTierBonus      = 0.5
	towerPublicChance   = 0.1
	towerAdvancedChance = 0.3
	towerEndAdvanced    = 2
	towerFemale         = 1
)

func (h *Handler) registerTower(dispatcher *rtmp.RPCDispatcher) {
	for method, play := range map[string]fairPlay{
		"getHMTXLSData":      h.towerStep(nil),
		"enterPubRoom":       h.towerStep(h.enterPublicRoom),
		"enterAdvRoom":       h.towerStep(h.enterAdvancedRoom),
		"endHMTXLRoom":       h.towerStep(h.leaveTowerRoom),
		"getHMTAward":        h.towerStep(h.takeTowerAward),
		"onResetHMTProgress": h.restartTower,
	} {
		dispatcher.Register(method, h.fairHandler(method, play))
	}
}

func (h *Handler) towerStep(step func(*rtmp.RPCContext, *domainchar.Character, []interface{}) error) fairPlay {
	return func(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
		if h.tower == nil {
			return nil, pkgerrors.ErrSystemError
		}
		if step != nil {
			if err := step(ctx, character, args); err != nil {
				return nil, h.refuseTower(ctx, character.ID, err)
			}
		}
		return nil, h.sendTowerRooms(ctx, character)
	}
}

func (h *Handler) towerGuest(character *domainchar.Character, start time.Time) tower.Guest {
	guest := tower.Guest{ID: character.ID, Name: character.Name, Start: start}
	if h.gameData == nil {
		return guest
	}
	if class := h.gameData.GetClass(character.ClassID); class != nil {
		guest.Icon = int64(class.IconCodeMale)
		if character.Gender == towerFemale {
			guest.Icon = int64(class.IconCodeFemale)
		}
	}
	return guest
}

func guestPayload(guest tower.Guest) map[string]interface{} {
	return map[string]interface{}{
		"cid": strconv.FormatInt(guest.ID, 10), "name": guest.Name, "iconCode": guest.Icon, "st": guest.Start.UnixMilli(),
	}
}

func (h *Handler) sendTowerRooms(ctx *rtmp.RPCContext, character *domainchar.Character) error {
	state, err := h.tower.View(ctx.Context, character.ID)
	if err != nil {
		return err
	}
	now := h.tower.Now()
	if !tower.Open(now) && !state.Ready(now) {
		return ctx.Connection.SendCallback("onHMTXLSData", nil)
	}
	payload := map[string]interface{}{"now": now.UnixMilli()}
	if state.Top > 0 {
		payload["lev"] = state.Tier()
	}
	if state.Ready(now) {
		payload["awd"] = true
	}
	if state.Training() {
		guest := h.towerGuest(character, state.Start)
		h.towerRooms.Sync(guest, state.Advanced)
		if state.Advanced {
			payload["advdata"] = guestPayload(guest)
		} else {
			payload["nmldata"] = guestPayload(guest)
		}
	}
	seats, public := h.towerRooms.List(now)
	seated := make(map[string]interface{}, len(seats))
	for seat, guest := range seats {
		row := guestPayload(guest)
		row["ab"] = 0
		if guest.CanBeTaken(now) {
			row["ab"] = 1
		}
		seated[strconv.Itoa(seat)] = row
	}
	shown := make(map[string]interface{}, len(public))
	for i, guest := range public {
		shown[strconv.Itoa(i+1)] = guestPayload(guest)
	}
	payload["pubdata"] = map[string]interface{}{"plist": shown, "plistadv": seated, "flagat": state.AdvancedLeft(now)}
	return ctx.Connection.SendCallback("onHMTXLSData", payload)
}

func (h *Handler) enterPublicRoom(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) error {
	if err := h.towerDuels.HasDuelPet(ctx.Context, character.ID); err != nil {
		return err
	}
	_, err := h.tower.Train(ctx.Context, character.ID, false)
	return err
}

func (h *Handler) enterAdvancedRoom(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) error {
	numbers, err := fairNumbers(args, 1)
	if err != nil {
		return err
	}
	if err := h.towerDuels.HasDuelPet(ctx.Context, character.ID); err != nil {
		return err
	}
	price := character.Level * tower.HonorPerLevel
	if character.Honor < price {
		return errTowerHonor
	}
	state, err := h.tower.View(ctx.Context, character.ID)
	if err != nil {
		return err
	}
	now := h.tower.Now()
	switch {
	case !tower.Open(now):
		return tower.ErrClosed
	case state.Top == 0:
		return tower.ErrNoFloor
	case state.Training() || state.Shares > 0:
		return tower.ErrBusy
	case state.AdvancedLeft(now) == 0:
		return tower.ErrUsed
	}
	seat := numbers[0]
	holder, taken, open := h.towerRooms.Holder(seat, now)
	if taken {
		if err := h.fightForSeat(ctx, character, holder, open); err != nil {
			return err
		}
	}
	guest := h.towerGuest(character, now)
	if err := h.towerRooms.Sit(seat, guest, holder.ID); err != nil {
		return err
	}
	if err := h.payTowerSeat(ctx, character, price); err != nil {
		h.towerRooms.Leave(character.ID)
		if taken {
			h.towerRooms.Sync(holder, true)
		}
		return err
	}
	if taken {
		h.evictTowerHolder(ctx, character, holder)
	}
	return ctx.Connection.SendCallback("onUPP", map[string]interface{}{"honor": character.Honor})
}

func (h *Handler) fightForSeat(ctx *rtmp.RPCContext, character *domainchar.Character, holder tower.Guest, open bool) error {
	if !open {
		return tower.ErrSeat
	}
	won, err := h.towerDuels.Duel(ctx.Context, character.ID, holder.ID)
	if err != nil {
		return err
	}
	if !won {
		h.tellTowerHolder(holder.ID, "Đã đánh bại {enemy}, thành công bảo vệ tư cách tu luyện cao cấp.", character.Name)
		return errTowerLost
	}
	return nil
}

func (h *Handler) payTowerSeat(ctx *rtmp.RPCContext, character *domainchar.Character, price int) error {
	character.Honor -= price
	if err := h.characterRepo.Update(ctx.Context, character); err != nil {
		character.Honor += price
		return err
	}
	_, err := h.tower.Train(ctx.Context, character.ID, true)
	if err == nil {
		return nil
	}
	character.Honor += price
	if refundErr := h.characterRepo.Update(ctx.Context, character); refundErr != nil {
		h.logger.Error("tower seat payment not given back", zap.Int64("character_id", character.ID), zap.Int("honor", price), zap.Error(refundErr))
	}
	return err
}

func (h *Handler) evictTowerHolder(ctx *rtmp.RPCContext, character *domainchar.Character, holder tower.Guest) {
	if _, err := h.tower.Evict(ctx.Context, holder.ID); err != nil {
		h.logger.Error("tower seat holder not moved out", zap.Int64("character_id", holder.ID), zap.Error(err))
	}
	h.tellTowerHolder(holder.ID, "Đã bị {enemy} đánh bại, mất tư cách tu luyện cao cấp. Bạn đã có thể nhận thưởng", character.Name)
	_ = ctx.Connection.SendCallback("onHMTXLSMSG", "Khiêu chiến thành công "+holder.Name+", cướp đoạt thành công phòng tu luyện cao cấp, có 2 giờ phòng hộ, không ai có thể cướp đoạt.")
}

func (h *Handler) tellTowerHolder(characterID int64, text, enemy string) {
	if h.rtmpServer == nil {
		return
	}
	if err := h.rtmpServer.BroadcastToCharacter(characterID, "onHMTXLSMSG", strings.ReplaceAll(text, "{enemy}", enemy)); err != nil {
		h.logger.Debug("tower seat holder not told", zap.Int64("character_id", characterID), zap.Error(err))
	}
}

func (h *Handler) leaveTowerRoom(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) error {
	numbers, err := fairNumbers(args, 1)
	if err != nil {
		return err
	}
	if numbers[0] == towerEndAdvanced {
		return tower.ErrTraining
	}
	if _, err := h.tower.Cancel(ctx.Context, character.ID); err != nil {
		return err
	}
	h.towerRooms.Leave(character.ID)
	return nil
}

func (h *Handler) takeTowerAward(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) error {
	award, _, err := h.tower.Take(ctx.Context, character.ID)
	if err != nil {
		return err
	}
	h.towerRooms.Leave(character.ID)
	if award.Advanced {
		ctx.RecordDaily(appactivity.DiaryTowerHard)
	} else if h.dailyActService != nil {
		h.dailyActService.RecordNext(ctx.Context, character.ID, appactivity.DiaryTower, appactivity.DiaryTowerTimes)
	}
	exp, essence := towerShare(award, rand.Float64)
	if err := h.giveGamePoints(ctx, character, domainchar.CurrencyHeiyaoshiPoint2, essence); err != nil {
		h.logger.Error("tower essence not given", zap.Int64("character_id", character.ID), zap.Int("essence", essence), zap.Error(err))
	}
	h.giveMazeExp(ctx, character.ID, exp)
	return nil
}

func towerShare(award tower.Award, roll func() float64) (exp float64, essence int) {
	rate, chance := towerPublicExp, towerPublicChance
	if award.Advanced {
		rate, chance = towerAdvancedExp, towerAdvancedChance
	}
	for range award.Shares {
		if roll() < chance {
			essence += 1 + award.Tier
		}
	}
	return rate * float64(award.Shares) * (1 + towerTierBonus*float64(award.Tier)), essence
}
