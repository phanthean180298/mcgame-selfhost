// "Bảo Vệ Vô Ưu" and "Ma Binh Giáng Thế": the fights against the monsters on the open maps and what their scripts pay.
// The experience of "five battles" is counted from the monsters of the fight that was won.
package activity

import (
	"context"
	"errors"
	"math/rand/v2"

	"mcgame-server/internal/application/bandits"
	"mcgame-server/internal/application/dongxuan"
	"mcgame-server/internal/application/outbreak"
	"mcgame-server/internal/application/trials"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

var raidMessages = map[error]string{
	outbreak.ErrClosed:    "Sự kiện chưa mở",
	outbreak.ErrLevel:     "Chưa đủ cấp để tham gia sự kiện này",
	outbreak.ErrGone:      "Mục tiêu này không còn nữa",
	outbreak.ErrBusy:      "Mục tiêu này đang có người khác",
	bandits.ErrTeam:       "Cần nhóm từ 3 thành viên bang trở lên",
	bandits.ErrGuild:      "Chỉ thành viên của bang bị xâm lấn mới có thể tham gia",
	dongxuan.ErrNoSignUp:  "Có người trong nhóm chưa báo danh hoặc khác đội",
	dongxuan.ErrLocked:    "Đội của bạn tạm thời không thể tấn công Kẻ Xâm Lược Tím và Cam",
	errHallLeader:         "Chỉ trưởng nhóm mới có thể bắt đầu trận đấu",
	errMirageFar:          "Mục tiêu quá xa",
	errMirageDead:         "Hãy hồi phục HP trước khi chiến đấu",
	pkgerrors.ErrInBattle: "Không thể thao tác khi đang chiến đấu",
}

type raidRule struct {
	sees    func(characterID int64) bool
	allow   func(roster []int64, monster outbreak.Monster) error
	prepare func(battle *combatdomain.Battle, roster []int64, monster outbreak.Monster)
	won     func(roster []int64, monster outbreak.Monster)
}

func (h *Handler) addRaid(raid *outbreak.Raid, rule raidRule) {
	if h.raidRules == nil {
		h.raidRules = map[*outbreak.Raid]raidRule{}
	}
	h.raids, h.raidRules[raid] = append(h.raids, raid), rule
}

func (h *Handler) raidOf(id int) *outbreak.Raid {
	for _, raid := range h.raids {
		if raid.Has(id) {
			return raid
		}
	}
	return nil
}

func (h *Handler) meetPirate(ctx *rtmp.RPCContext, id int, quiet bool) (bool, error) {
	raid := h.raidOf(id)
	if raid == nil {
		return false, nil
	}
	character, err := h.gamePlayer(ctx, "meetPirate")
	if err != nil {
		return true, err
	}
	err = h.startPirateFight(ctx, raid, character, id)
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

func (h *Handler) raidRoster(ctx *rtmp.RPCContext, character *domainchar.Character, mapID, minLevel int) ([]int64, error) {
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
		if err == nil && member.CurrentHP > 0 && member.Level >= minLevel {
			roster = append(roster, id)
		}
	}
	return roster, nil
}

func (h *Handler) startPirateFight(ctx *rtmp.RPCContext, raid *outbreak.Raid, character *domainchar.Character, id int) error {
	if ctx.Connection.IsInBattle() {
		return pkgerrors.ErrInBattle
	}
	if character.CurrentHP <= 0 {
		return errMirageDead
	}
	mapID, _ := ctx.Connection.GetSceneInfo()
	roster, err := h.raidRoster(ctx, character, mapID, raid.MinLevel())
	if err != nil {
		return err
	}
	monster, err := raid.Claim(mapID, id, character.Level)
	if err != nil {
		return err
	}
	if !h.mazeTravel.NearWanderer(ctx, character.ID, monster.X, monster.Y, mirageRoam) {
		err = errMirageFar
	} else if allow := h.raidRules[raid].allow; allow != nil {
		err = allow(roster, monster)
	}
	if err == nil {
		err = h.openPirateFight(ctx, raid, character, monster, roster)
	}
	if err != nil {
		raid.Settle(id, false)
	}
	return err
}

func (h *Handler) openPirateFight(ctx *rtmp.RPCContext, raid *outbreak.Raid, character *domainchar.Character, monster outbreak.Monster, roster []int64) error {
	enemies := h.trialEnemies(trials.Floor{Level: character.Level, Creatures: outbreak.SquadOf(monster.NPC)})
	battle, err := h.combatService.StartPVEBattleWithRoster(context.Background(), roster, monster.MapID, ctx.Connection.GetChannelID(), enemies, ctx.Connection.IsPlayerInFront())
	if err != nil {
		return err
	}
	if prepare := h.raidRules[raid].prepare; prepare != nil {
		prepare(battle, roster, monster)
	}
	battleExp := 0
	for _, participant := range battle.Participants {
		if participant.Side != combatdomain.SidePlayer {
			battleExp += participant.ExpReward
		}
	}
	battleExp /= len(roster)
	battle.OnEnded = func(winner combatdomain.Side) {
		h.endPirateFight(raid, monster, roster, battleExp, winner == combatdomain.SidePlayer)
	}
	for _, id := range roster {
		if caller := h.callerOf(id); caller != nil {
			h.openMenuBattle(caller, id, battle)
		}
	}
	return nil
}

func (h *Handler) endPirateFight(raid *outbreak.Raid, monster outbreak.Monster, roster []int64, battleExp int, won bool) {
	gone, chief := raid.Settle(monster.ID, won)
	if gone {
		h.tellRaid(raid, monster.MapID, "onNpcOff", monster.ID)
	}
	if chief != nil {
		raidStage{h, raid}.Appear([]outbreak.Monster{*chief})
		h.rtmpServer.BroadcastToAll("onSystemMidMsg", "Thủ Lĩnh Hải Tặc đã xuất hiện tại Lê Dương Bắc!")
	}
	if !won {
		return
	}
	if pay := h.raidRules[raid].won; pay != nil {
		pay(roster, monster)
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
