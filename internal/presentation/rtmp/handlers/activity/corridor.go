// Open-sourced by BaoLT

// Endless Corridor: walking between its rooms, the group fight against a floor's guard and the bags.
// Rules live in application/corridor. Only the leader of a group starts a fight; members on the same map
// who can fight join it, and each of them who had not beaten the floor yet moves up. The leader takes the group
// from room to room; the room follows the progress of the leader, the fight that of the lowest member.
package activity

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"mcgame-server/internal/application/corridor"
	"mcgame-server/internal/application/trials"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

var (
	errCorridorLeader = errors.New("only the leader starts an endless corridor fight")
	errCorridorLevel  = errors.New("level too low for the endless corridor")
	errCorridorHP     = errors.New("no health left for the endless corridor")

	corridorMessages = map[error]string{
		corridor.ErrNothing: "Hãy vượt qua ít nhất 1 tầng Hành Lang Vô Tận",
		corridor.ErrTaken:   "Hôm nay bạn đã nhận thưởng",
		corridor.ErrLocked:  "Hãy đánh bại bảo vệ của tầng này trước",
		errCorridorLeader:   "Bạn không phải là nhóm trưởng",
		errCorridorLevel:    fmt.Sprintf("Cấp %d trở lên mới có thể vào Hành Lang Vô Tận", corridor.MinLevel),
		errCorridorHP:       "Hãy hồi phục HP trước khi chiến đấu",
	}
)

func (h *Handler) SetCorridor(service *corridor.Service) { h.corridor = service }

func (h *Handler) refuseCorridor(ctx *rtmp.RPCContext, err error) error {
	if err == nil {
		return nil
	}
	message := "Thao tác chưa thành công, hãy thử lại"
	for known, text := range corridorMessages {
		if errors.Is(err, known) {
			message = text
		}
	}
	h.logger.Warn("endless corridor request refused", zap.String("character_id", ctx.CharacterID), zap.Error(err))
	return ctx.Connection.SendCallback("onSystemSay", message)
}

func (h *Handler) corridorPlayer(ctx *rtmp.RPCContext) (*domainchar.Character, corridor.State, error) {
	character, err := h.gamePlayer(ctx, "corridor")
	if err != nil {
		return nil, corridor.State{}, err
	}
	if h.corridor == nil || h.combatService == nil || h.gameData == nil {
		return nil, corridor.State{}, pkgerrors.ErrSystemError
	}
	state, err := h.corridor.View(ctx.Context, character.ID)
	return character, state, err
}

func (h *Handler) corridorTeam(ctx *rtmp.RPCContext, character *domainchar.Character) (roster []int64, floor int, err error) {
	leader, team, err := h.eventTeam(ctx.Context, character)
	if err != nil {
		return nil, 0, err
	}
	if leader.ID != character.ID {
		return nil, 0, errCorridorLeader
	}
	mapID, _ := ctx.Connection.GetSceneInfo()
	roster, lowest := []int64{character.ID}, corridor.Floors()
	for _, id := range team {
		if id != character.ID && h.canJoinCorridor(ctx.Context, id, mapID) {
			roster = append(roster, id)
		}
	}
	for _, id := range roster {
		state, err := h.corridor.View(ctx.Context, id)
		if err != nil {
			return nil, 0, err
		}
		lowest = min(lowest, state.Climbed)
	}
	return roster, corridor.NextFloor(lowest), nil
}

func (h *Handler) canJoinCorridor(ctx context.Context, id int64, mapID int) bool {
	caller := h.callerOf(id)
	if caller == nil || caller.Connection.IsInBattle() {
		return false
	}
	if current, _ := caller.Connection.GetSceneInfo(); current != mapID {
		return false
	}
	member, err := h.characterRepo.FindByID(ctx, id)
	return err == nil && member.CurrentHP > 0 && member.Level >= corridor.MinLevel
}

func (h *Handler) CorridorProgress(ctx *rtmp.RPCContext) (climbed, next int, err error) {
	_, state, err := h.corridorPlayer(ctx)
	return state.Climbed, corridor.NextFloor(state.Climbed), err
}

func (h *Handler) EnterCorridor(ctx *rtmp.RPCContext, continued bool) error {
	character, state, err := h.corridorPlayer(ctx)
	if err != nil {
		return err
	}
	if ctx.Connection.IsInBattle() {
		return nil
	}
	if character.Level < corridor.MinLevel {
		return h.refuseCorridor(ctx, errCorridorLevel)
	}
	floor := 1
	if continued {
		floor = corridor.NextFloor(state.Climbed)
	}
	return h.leadIntoCorridor(ctx, character.ID, corridor.MapOf(floor))
}

func (h *Handler) NextCorridorRoom(ctx *rtmp.RPCContext) error {
	character, state, err := h.corridorPlayer(ctx)
	if err != nil {
		return err
	}
	if ctx.Connection.IsInBattle() {
		return nil
	}
	current, _ := ctx.Connection.GetSceneInfo()
	room, err := corridor.Following(current, state.Climbed)
	if err != nil {
		return h.refuseCorridor(ctx, err)
	}
	return h.leadIntoCorridor(ctx, character.ID, room)
}

func (h *Handler) leadIntoCorridor(ctx *rtmp.RPCContext, characterID int64, room int) error {
	team := h.followersOf(ctx, characterID)
	if err := h.goToEvent(ctx, characterID, room); err != nil {
		return err
	}
	h.bring(ctx, team, func(caller *rtmp.RPCContext, member *domainchar.Character) error {
		if member.Level < corridor.MinLevel {
			return errCorridorLevel
		}
		return h.goToEvent(caller, member.ID, room)
	}, func(caller *rtmp.RPCContext, err error) { _ = h.refuseCorridor(caller, err) })
	return nil
}

func (h *Handler) ShowCorridorGuard(ctx *rtmp.RPCContext) error {
	character, _, err := h.corridorPlayer(ctx)
	if err != nil {
		return err
	}
	_, number, err := h.corridorTeam(ctx, character)
	if err != nil {
		return h.refuseCorridor(ctx, err)
	}
	floor := corridor.FloorOf(number)
	names := make([]string, 0, len(floor.Boss))
	for _, id := range floor.Boss {
		if creature := h.gameData.GetCreature(id); creature != nil {
			names = append(names, plainMonsterName(creature.Name))
		}
	}
	return ctx.Connection.SendCallback("a", fmt.Sprintf("Tầng Boss nhóm khiêu chiến: Tầng %d\n%s (cấp %d)", number, strings.Join(names, ", "), floor.Level))
}

func (h *Handler) FightCorridor(ctx *rtmp.RPCContext) error {
	character, _, err := h.corridorPlayer(ctx)
	if err != nil {
		return err
	}
	mapID, _ := ctx.Connection.GetSceneInfo()
	switch {
	case ctx.Connection.IsInBattle() || !corridor.IsRoom(mapID):
		return nil
	case character.Level < corridor.MinLevel:
		return h.refuseCorridor(ctx, errCorridorLevel)
	case character.CurrentHP <= 0:
		return h.refuseCorridor(ctx, errCorridorHP)
	}
	roster, number, err := h.corridorTeam(ctx, character)
	if err != nil {
		return h.refuseCorridor(ctx, err)
	}
	floor := corridor.FloorOf(number)
	enemies := h.trialEnemies(trials.Floor{Level: floor.Level, Boss: floor.Boss, Creatures: floor.Creatures})
	battle, err := h.combatService.StartPVEBattleWithRoster(context.Background(), roster, mapID, ctx.Connection.GetChannelID(), enemies, ctx.Connection.IsPlayerInFront())
	if err != nil {
		return h.refuseCorridor(ctx, err)
	}
	battle.OnEnded = func(winner combatdomain.Side) {
		if winner == combatdomain.SidePlayer {
			for _, id := range roster {
				h.corridorBeaten(id, number)
			}
		}
	}
	for _, id := range roster {
		if caller := h.callerOf(id); caller != nil {
			h.openMenuBattle(caller, id, battle)
		}
	}
	return nil
}

func (h *Handler) corridorBeaten(id int64, floor int) {
	err := h.corridor.Beaten(context.Background(), id, floor)
	if errors.Is(err, corridor.ErrFloor) {
		return
	}
	if err != nil {
		h.logger.Error("endless corridor win not saved", zap.Int64("character_id", id), zap.Int("floor", floor), zap.Error(err))
		return
	}
	caller := h.callerOf(id)
	if caller == nil {
		return
	}
	_ = caller.Connection.SendCallback("onSystemSay", fmt.Sprintf("Đã vượt qua tầng %d Hành Lang Vô Tận", floor))
	h.payCorridorOwed(caller, id)
}

func (h *Handler) payCorridorOwed(ctx *rtmp.RPCContext, id int64) {
	for {
		bag, err := h.corridor.TakeOwed(ctx.Context, id)
		if err != nil {
			if !errors.Is(err, corridor.ErrNothing) {
				h.logger.Error("endless corridor bag not read", zap.Int64("character_id", id), zap.Error(err))
			}
			return
		}
		if !h.giveCorridorBag(ctx, id, bag) {
			return
		}
	}
}

func (h *Handler) giveCorridorBag(ctx *rtmp.RPCContext, id int64, bag int) bool {
	if h.grantGameItem(ctx, id, bag, 1) == nil {
		return true
	}
	if err := h.corridor.Return(ctx.Context, id, bag); err != nil {
		h.logger.Error("endless corridor bag lost", zap.Int64("character_id", id), zap.Int("item_id", bag), zap.Error(err))
	}
	return false
}

func (h *Handler) TakeCorridorAward(ctx *rtmp.RPCContext) error {
	character, state, err := h.corridorPlayer(ctx)
	if err != nil {
		return err
	}
	if len(state.Owed) > 0 {
		h.payCorridorOwed(ctx, character.ID)
	}
	bag, err := h.corridor.TakeDaily(ctx.Context, character.ID)
	if errors.Is(err, corridor.ErrTaken) && len(state.Owed) > 0 {
		return nil
	}
	if err != nil {
		return h.refuseCorridor(ctx, err)
	}
	h.giveCorridorBag(ctx, character.ID, bag)
	return nil
}
