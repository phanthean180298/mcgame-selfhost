// "Chu Ma Điện" (map 2005): the way in and out, the fights of a whole team and what a win pays. A fight starts from
// the leader of the team, or from a member when the leader is not in the hall.
package activity

import (
	"context"
	"errors"
	"math/rand/v2"

	"mcgame-server/internal/application/demonhall"
	"mcgame-server/internal/application/trials"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/gamedata/predef"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

var (
	errHallLeader = errors.New("only the leader starts a fight")
	hallMessages  = map[error]string{
		demonhall.ErrClosed:   "{open}-{+5} {days} mới có thể vào Chu Ma Điện!",
		demonhall.ErrLevel:    "Cần đạt cấp 120 trở lên",
		demonhall.ErrTeam:     "Cần có nhóm ít nhất 3 người",
		demonhall.ErrFull:     "Chu Ma Điện đã đủ 5 nhóm",
		demonhall.ErrBeen:     "Hôm nay bạn đã vào Chu Ma Điện, không thể vào lại",
		demonhall.ErrGone:     "Mục tiêu này không còn nữa",
		demonhall.ErrBusy:     "Mục tiêu này đang có người khác",
		errHallLeader:         "Chỉ trưởng nhóm mới có thể bắt đầu trận đấu",
		errMirageFar:          "Mục tiêu quá xa",
		errMirageDead:         "Hãy hồi phục HP trước khi chiến đấu",
		pkgerrors.ErrInBattle: "Không thể thao tác khi đang chiến đấu",
	}
)

func (h *Handler) refuseHall(ctx *rtmp.RPCContext, characterID int64, err error) error {
	message := "Thao tác chưa thành công, hãy thử lại"
	for known, text := range hallMessages {
		if errors.Is(err, known) {
			message = eventplan.Fill(eventplan.DemonHall, text)
		}
	}
	h.logger.Warn("demon hall request refused", zap.String("method", ctx.Method), zap.Int64("character_id", characterID), zap.Error(err))
	return ctx.Connection.SendCallback("onSystemSay", message)
}

func (h *Handler) EnterDemonHall(ctx *rtmp.RPCContext) error {
	character, err := h.gamePlayer(ctx, "EnterDemonHall")
	if err != nil {
		return err
	}
	if h.demonHall == nil {
		return pkgerrors.ErrSystemError
	}
	if ctx.Connection.IsInBattle() {
		return h.refuseHall(ctx, character.ID, pkgerrors.ErrInBattle)
	}
	group, err := h.eventTeams.GetGroupByMember(ctx.Context, character.ID)
	if err != nil && !errors.Is(err, pkgerrors.ErrNotFound) {
		return err
	}
	teamID, size := int64(0), 0
	if group != nil {
		teamID, size = group.ID, len(group.Members)
	}
	if err := h.demonHall.Enter(character.ID, teamID, size, character.Level); err != nil {
		return h.refuseHall(ctx, character.ID, err)
	}
	return h.goToEvent(ctx, character.ID, demonhall.MapID)
}

func (h *Handler) LeaveDemonHall(ctx *rtmp.RPCContext) error {
	return h.leaveEventMap(ctx, demonhall.MapID)
}

func (h *Handler) meetHallMonster(ctx *rtmp.RPCContext, id int, quiet bool) (bool, error) {
	if h.demonHall == nil || !demonhall.IsMonster(id) {
		return false, nil
	}
	character, err := h.gamePlayer(ctx, "meetHallMonster")
	if err != nil {
		return true, err
	}
	err = h.startHallFight(ctx, character, id)
	if err == nil {
		return true, nil
	}
	if quiet {
		h.logger.Debug("hall monster did not start a fight", zap.Int64("character_id", character.ID), zap.Error(err))
		return true, nil
	}
	return true, h.refuseHall(ctx, character.ID, err)
}

func (h *Handler) hallRoster(ctx *rtmp.RPCContext, character *domainchar.Character) ([]int64, error) {
	leader, team, err := h.eventTeam(ctx.Context, character)
	if err != nil {
		return nil, err
	}
	if leader.ID != character.ID {
		if head := h.callerOf(leader.ID); head != nil {
			if mapID, _ := head.Connection.GetSceneInfo(); mapID == demonhall.MapID {
				return nil, errHallLeader
			}
		}
	}
	roster := []int64{character.ID}
	for _, id := range team {
		if id != character.ID && h.canJoinHall(ctx.Context, id) {
			roster = append(roster, id)
		}
	}
	return roster, nil
}

func (h *Handler) canJoinHall(ctx context.Context, id int64) bool {
	caller := h.callerOf(id)
	if caller == nil || caller.Connection.IsInBattle() || !h.demonHall.MayStay(id) {
		return false
	}
	if mapID, _ := caller.Connection.GetSceneInfo(); mapID != demonhall.MapID {
		return false
	}
	member, err := h.characterRepo.FindByID(ctx, id)
	return err == nil && member.CurrentHP > 0
}

func (h *Handler) startHallFight(ctx *rtmp.RPCContext, character *domainchar.Character, id int) error {
	if ctx.Connection.IsInBattle() {
		return pkgerrors.ErrInBattle
	}
	if mapID, _ := ctx.Connection.GetSceneInfo(); mapID != demonhall.MapID {
		return demonhall.ErrGone
	}
	if character.CurrentHP <= 0 {
		return errMirageDead
	}
	roster, err := h.hallRoster(ctx, character)
	if err != nil {
		return err
	}
	monster, err := h.demonHall.Claim(character.ID, id)
	if err != nil {
		return err
	}
	if !h.mazeTravel.NearWanderer(ctx, character.ID, monster.X, monster.Y, mirageRoam) {
		err = errMirageFar
	} else {
		err = h.openHallFight(ctx, character, monster, roster)
	}
	if err != nil {
		h.demonHall.Settle(id, false)
	}
	return err
}

func (h *Handler) openHallFight(ctx *rtmp.RPCContext, character *domainchar.Character, monster demonhall.Monster, roster []int64) error {
	lead, others := demonhall.SquadOf(monster.NPC)
	floor := trials.Floor{Level: character.Level, Creatures: append(append([]int{}, lead...), others...)}
	if monster.NPC == demonhall.King {
		floor.Boss, floor.Creatures = lead, others
	}
	battle, err := h.combatService.StartPVEBattleWithRoster(context.Background(), roster, demonhall.MapID, ctx.Connection.GetChannelID(), h.trialEnemies(floor), ctx.Connection.IsPlayerInFront())
	if err != nil {
		return err
	}
	battle.OnEnded = func(winner combatdomain.Side) { h.endHallFight(monster, roster, winner == combatdomain.SidePlayer) }
	for _, id := range roster {
		if caller := h.callerOf(id); caller != nil {
			h.openMenuBattle(caller, id, battle)
		}
	}
	return nil
}

func (h *Handler) endHallFight(monster demonhall.Monster, roster []int64, won bool) {
	guests := h.demonHall.Guests()
	for _, id := range h.demonHall.Settle(monster.ID, won) {
		h.tellOnMap(guests, demonhall.MapID, "onNpcOff", id)
	}
	if !won {
		return
	}
	reward, roll := demonhall.RewardOf(monster.NPC), rand.IntN(1<<30)
	for _, id := range roster {
		h.payHallFight(id, reward, func(size int) int { return roll % size })
	}
	if monster.NPC == demonhall.King {
		h.tellOnMap(guests, demonhall.MapID, "onSystemSay", "Chu Ma Vương đã bị đánh bại, 2 phút nữa mọi người sẽ được đưa về thành")
	}
}

func (h *Handler) payHallFight(id int64, reward demonhall.Reward, roll func(int) int) {
	caller := h.callerOf(id)
	if caller == nil {
		h.logger.Warn("demon hall prize not given, player is away", zap.Int64("character_id", id))
		return
	}
	h.giveMazeExp(caller, id, reward.Exp)
	character, err := h.characterRepo.FindByID(caller.Context, id)
	if err != nil {
		h.logger.Error("demon hall money not given", zap.Int64("character_id", id), zap.Error(err))
		return
	}
	level := min(max(character.Level, 0), len(predef.BasicGetMoney)-1)
	character.MoneyBind += int64(float64(predef.BasicGetMoney[level]) * reward.Money)
	if err := h.characterRepo.Update(caller.Context, character); err != nil {
		h.logger.Error("demon hall money not saved", zap.Int64("character_id", id), zap.Error(err))
		return
	}
	_ = caller.Connection.SendCallback("onUPP", map[string]interface{}{"moneyBind": character.MoneyBind})
	h.giveMazeBadge(caller, id, reward.Badge(character.Level, roll))
}
