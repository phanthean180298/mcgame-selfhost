// "Bảo Vệ Vô Ưu": the fights against the pirates on the open maps and what the scripts of the pirates pay. The
// experience of "five battles" is counted from the monsters of the fight that was won.
package activity

import (
	"context"
	"errors"
	"math/rand/v2"

	"mcgame-server/internal/application/outbreak"
	"mcgame-server/internal/application/trials"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

var raidMessages = map[error]string{
	outbreak.ErrClosed:    "Sự kiện Bảo Vệ Vô Ưu chưa mở",
	outbreak.ErrLevel:     "Cần đạt cấp 30 trở lên",
	outbreak.ErrGone:      "Mục tiêu này không còn nữa",
	outbreak.ErrBusy:      "Mục tiêu này đang có người khác",
	errHallLeader:         "Chỉ trưởng nhóm mới có thể bắt đầu trận đấu",
	errMirageFar:          "Mục tiêu quá xa",
	errMirageDead:         "Hãy hồi phục HP trước khi chiến đấu",
	pkgerrors.ErrInBattle: "Không thể thao tác khi đang chiến đấu",
}

func (h *Handler) meetPirate(ctx *rtmp.RPCContext, id int, quiet bool) (bool, error) {
	if h.raid == nil || !outbreak.IsMonster(id) {
		return false, nil
	}
	character, err := h.gamePlayer(ctx, "meetPirate")
	if err != nil {
		return true, err
	}
	err = h.startPirateFight(ctx, character, id)
	if err == nil {
		return true, nil
	}
	if quiet {
		h.logger.Debug("pirate did not start a fight", zap.Int64("character_id", character.ID), zap.Error(err))
		return true, nil
	}
	h.logger.Warn("pirate fight refused", zap.Int64("character_id", character.ID), zap.Error(err))
	message := "Thao tác chưa thành công, hãy thử lại"
	for known, text := range raidMessages {
		if errors.Is(err, known) {
			message = text
		}
	}
	return true, ctx.Connection.SendCallback("onSystemSay", message)
}

func (h *Handler) onRaidMap(id int64, mapID, channelID int) bool {
	caller := h.callerOf(id)
	if caller == nil {
		return false
	}
	current, _ := caller.Connection.GetSceneInfo()
	return current == mapID && caller.Connection.GetChannelID() == channelID
}

func (h *Handler) raidRoster(ctx *rtmp.RPCContext, character *domainchar.Character, mapID int) ([]int64, error) {
	leader, team, err := h.eventTeam(ctx.Context, character)
	if err != nil {
		return nil, err
	}
	channelID := ctx.Connection.GetChannelID()
	if leader.ID != character.ID && h.onRaidMap(leader.ID, mapID, channelID) {
		return nil, errHallLeader
	}
	roster := []int64{character.ID}
	for _, id := range team {
		if id == character.ID || !h.onRaidMap(id, mapID, channelID) || h.callerOf(id).Connection.IsInBattle() {
			continue
		}
		member, err := h.characterRepo.FindByID(ctx.Context, id)
		if err == nil && member.CurrentHP > 0 && member.Level >= outbreak.MinLevel {
			roster = append(roster, id)
		}
	}
	return roster, nil
}

func (h *Handler) startPirateFight(ctx *rtmp.RPCContext, character *domainchar.Character, id int) error {
	if ctx.Connection.IsInBattle() {
		return pkgerrors.ErrInBattle
	}
	if character.CurrentHP <= 0 {
		return errMirageDead
	}
	mapID, _ := ctx.Connection.GetSceneInfo()
	roster, err := h.raidRoster(ctx, character, mapID)
	if err != nil {
		return err
	}
	monster, err := h.raid.Claim(mapID, id, character.Level)
	if err != nil {
		return err
	}
	if !h.mazeTravel.NearWanderer(ctx, character.ID, monster.X, monster.Y, mirageRoam) {
		err = errMirageFar
	} else {
		err = h.openPirateFight(ctx, character, monster, roster)
	}
	if err != nil {
		h.raid.Settle(id, false)
	}
	return err
}

func (h *Handler) openPirateFight(ctx *rtmp.RPCContext, character *domainchar.Character, monster outbreak.Monster, roster []int64) error {
	enemies := h.trialEnemies(trials.Floor{Level: character.Level, Creatures: outbreak.SquadOf(monster.NPC)})
	battle, err := h.combatService.StartPVEBattleWithRoster(context.Background(), roster, monster.MapID, ctx.Connection.GetChannelID(), enemies, ctx.Connection.IsPlayerInFront())
	if err != nil {
		return err
	}
	battleExp := 0
	for _, participant := range battle.Participants {
		if participant.Side != combatdomain.SidePlayer {
			battleExp += participant.ExpReward
		}
	}
	battleExp /= len(roster)
	battle.OnEnded = func(winner combatdomain.Side) {
		h.endPirateFight(monster, roster, battleExp, winner == combatdomain.SidePlayer)
	}
	for _, id := range roster {
		if caller := h.callerOf(id); caller != nil {
			h.openMenuBattle(caller, id, battle)
		}
	}
	return nil
}

func (h *Handler) endPirateFight(monster outbreak.Monster, roster []int64, battleExp int, won bool) {
	gone, chief := h.raid.Settle(monster.ID, won)
	if gone {
		h.tellRaidMap(monster.MapID, "onNpcOff", monster.ID)
	}
	if chief != nil {
		raidStage{h}.Appear([]outbreak.Monster{*chief})
		h.rtmpServer.BroadcastToAll("onSystemSay", "Thủ Lĩnh Hải Tặc đã xuất hiện tại Lê Dương Bắc!")
	}
	if !won {
		return
	}
	reward := outbreak.RewardOf(monster.NPC)
	for _, id := range roster {
		caller := h.callerOf(id)
		if caller == nil {
			h.logger.Warn("pirate prize not given, player is away", zap.Int64("character_id", id))
			continue
		}
		h.payPirateFight(caller, id, reward, battleExp)
	}
}

func (h *Handler) payPirateFight(caller *rtmp.RPCContext, id int64, reward outbreak.Reward, battleExp int) {
	character, err := h.characterRepo.FindByID(caller.Context, id)
	if err != nil {
		h.logger.Error("pirate prize not given", zap.Int64("character_id", id), zap.Error(err))
		return
	}
	h.giveMazeExp(caller, id, float64(reward.Battles*battleExp)/float64(baseExp(character.Level)))
	h.giveMazeBadge(caller, id, reward.MedalFor(character.Level, rand.IntN))
}
