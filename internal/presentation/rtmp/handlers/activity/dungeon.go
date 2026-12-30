// Walking through a dungeon by hand: the gate, the way in for a whole group, the fights with the troops of the
// original data and what a won fight pays. As the original rules say, everybody brings the thing that opens the
// dungeon, only the leader opens it and starts the fights, and changing the channel throws a player out.
// A fight needs a quest of the dungeon that still hunts one of the troop, so a boss cannot be fought for nothing.
package activity

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"strconv"
	"time"

	"mcgame-server/internal/application/autotask"
	appcombat "mcgame-server/internal/application/combat"
	"mcgame-server/internal/application/dungeon"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const dungeonGuide = `1. Mỗi người trong nhóm cần mang theo vật phẩm mở phụ bản, nhận ở Sử Giả Mở Phụ Bản tại Tiên Lạp Thành
2. Trưởng nhóm mở phụ bản cho cả nhóm và bắt đầu các trận đánh, mỗi người tự nhận và trả nhiệm vụ của mình
3. Mỗi ngày đi được 3 lần, tính chung với tự động hoàn thành phụ bản
4. Phụ bản đã mở được giữ trong 24 giờ, nếu ra ngoài thì vào lại không mất thêm vật phẩm
5. Nếu đổi kênh sẽ bị đẩy ra khỏi phụ bản`

var (
	errDungeonLeader = errors.New("bạn không phải là nhóm trưởng")
	errDungeonAway   = errors.New("đang không trực tuyến, đang chiến đấu hoặc ở kênh khác")
	errDungeonFar    = errors.New("hãy lại gần người gác cổng")
)

type dungeonWalks interface {
	CheckWalk(ctx context.Context, charID int64, group int) error
	OpenWalk(ctx context.Context, charID int64, group int) ([]*domainitem.Item, error)
	Walks(ctx context.Context, charID int64, lasts time.Duration) (map[int]time.Time, error)
	WinWalkFight(ctx context.Context, charID int64, group, boss int, lasts time.Duration) (float64, error)
}

type dungeonQuests interface {
	GetCompletedQuestIDs(ctx context.Context, charID int64) ([]int, error)
	DropActive(ctx context.Context, charID int64, questIDs []int) ([]int, error)
	StillHunts(ctx context.Context, charID int64, questIDs []int, creatures map[int]bool) (bool, error)
}

func (h *Handler) SetDungeons(walks dungeonWalks, quests dungeonQuests) {
	h.dungeonWalks, h.dungeonQuests = walks, quests
}

func (h *Handler) dungeonHere(ctx *rtmp.RPCContext) (dungeon.Plan, error) {
	if h.dungeonWalks == nil || h.gameData == nil || ctx.Connection == nil {
		return dungeon.Plan{}, pkgerrors.ErrSystemError
	}
	mapID, _ := ctx.Connection.GetSceneInfo()
	for _, plan := range dungeon.Plans() {
		if gate := h.gameData.GetNPC(plan.Gate); gate != nil && int(gate.PosMapID) == mapID {
			return plan, nil
		}
	}
	return dungeon.Plan{}, errDungeonFar
}

func (h *Handler) ShowDungeonGuide(ctx *rtmp.RPCContext) error {
	return ctx.Connection.SendCallback("a", dungeonGuide)
}

func (h *Handler) EnterDungeon(ctx *rtmp.RPCContext) error {
	character, err := h.gamePlayer(ctx, "EnterDungeon")
	if err != nil {
		return err
	}
	if err := h.enterDungeon(ctx, character); err != nil {
		h.logger.Warn("dungeon not entered", zap.Int64("character_id", character.ID), zap.Error(err))
		return ctx.Connection.SendCallback("onSystemSay", dungeonRefusal(err))
	}
	return nil
}

func dungeonRefusal(err error) string {
	for _, known := range []error{
		autotask.ErrDaily, autotask.ErrNoEntry, autotask.ErrRetry, autotask.ErrNoWalk,
		errDungeonLeader, errDungeonAway, errDungeonFar, errDungeonLevel,
	} {
		if errors.Is(err, known) {
			return err.Error()
		}
	}
	return "Thao tác chưa thành công, hãy thử lại"
}

var errDungeonLevel = errors.New("chưa đủ cấp để vào phụ bản")

func (h *Handler) enterDungeon(ctx *rtmp.RPCContext, character *domainchar.Character) error {
	plan, err := h.dungeonHere(ctx)
	if err != nil {
		return err
	}
	if ctx.Connection.IsInBattle() {
		return pkgerrors.ErrInBattle
	}
	gate := h.gameData.GetNPC(plan.Gate)
	if !h.mazeTravel.NearPoint(ctx, character.ID, int(gate.PosX), int(gate.PosY)) {
		return errDungeonFar
	}
	party, err := h.dungeonParty(ctx, character, plan)
	if err != nil {
		return err
	}
	open := make(map[int64]bool, len(party))
	for _, id := range party {
		if open[id], err = h.mayEnterDungeon(ctx.Context, id, plan); err != nil {
			return h.nameOfRefused(ctx.Context, character.ID, id, err)
		}
	}
	for _, id := range party {
		h.bringIntoDungeon(ctx, id, plan, open[id])
	}
	return nil
}

func (h *Handler) nameOfRefused(ctx context.Context, asker, id int64, err error) error {
	if asker == id {
		return err
	}
	member, findErr := h.characterRepo.FindByID(ctx, id)
	if findErr != nil {
		return err
	}
	return fmt.Errorf("%s: %w", member.Name, err)
}

func (h *Handler) dungeonParty(ctx *rtmp.RPCContext, character *domainchar.Character, plan dungeon.Plan) ([]int64, error) {
	leader, team, err := h.eventTeam(ctx.Context, character)
	if err != nil {
		return nil, err
	}
	if len(team) == 0 {
		return []int64{character.ID}, nil
	}
	if leader.ID != character.ID {
		if !h.isInDungeon(leader.ID, plan) {
			return nil, errDungeonLeader
		}
		return []int64{character.ID}, nil
	}
	for _, id := range team {
		caller := h.callerOf(id)
		if caller == nil || caller.Connection.IsInBattle() || caller.Connection.GetChannelID() != ctx.Connection.GetChannelID() {
			return nil, h.nameOfRefused(ctx.Context, character.ID, id, errDungeonAway)
		}
	}
	return team, nil
}

func (h *Handler) isInDungeon(id int64, plan dungeon.Plan) bool {
	caller := h.callerOf(id)
	if caller == nil {
		return false
	}
	mapID, _ := caller.Connection.GetSceneInfo()
	return slices.Contains(plan.Maps, mapID)
}

func (h *Handler) mayEnterDungeon(ctx context.Context, id int64, plan dungeon.Plan) (isOpen bool, err error) {
	character, err := h.characterRepo.FindByID(ctx, id)
	if err != nil {
		return false, err
	}
	if character.Level < plan.MinLevel {
		return false, fmt.Errorf("%w, cần cấp %d", errDungeonLevel, plan.MinLevel)
	}
	walks, err := h.dungeonWalks.Walks(ctx, id, dungeon.RunTime)
	if err != nil {
		return false, err
	}
	if _, open := walks[plan.Group]; open {
		done, err := h.dungeonQuests.GetCompletedQuestIDs(ctx, id)
		if err != nil || !plan.Finished(done) {
			return true, err
		}
	}
	return false, h.dungeonWalks.CheckWalk(ctx, id, plan.Group)
}

func (h *Handler) bringIntoDungeon(ctx *rtmp.RPCContext, id int64, plan dungeon.Plan, isOpen bool) {
	caller := ctx
	if ctx.CharacterID != strconv.FormatInt(id, 10) {
		caller = h.callerOf(id)
	}
	if caller == nil {
		return
	}
	if !isOpen {
		if err := h.startDungeonWalk(caller, id, plan); err != nil {
			h.logger.Warn("dungeon not opened", zap.Int64("character_id", id), zap.Int("dungeon", plan.Group), zap.Error(err))
			_ = caller.Connection.SendCallback("onSystemSay", dungeonRefusal(err))
			return
		}
	}
	if err := h.goToEvent(caller, id, plan.Entrance()); err != nil {
		h.logger.Error("player not brought into the dungeon", zap.Int64("character_id", id), zap.Int("dungeon", plan.Group), zap.Error(err))
	}
}

func (h *Handler) startDungeonWalk(ctx *rtmp.RPCContext, id int64, plan dungeon.Plan) error {
	used, err := h.dungeonWalks.OpenWalk(ctx.Context, id, plan.Group)
	if err != nil {
		return err
	}
	for _, thing := range used {
		if thing.StackCount <= 0 {
			_ = ctx.Connection.SendCallback("onDelCharactorSlot", float64(thing.ID), float64(thing.CalculateSID()))
			continue
		}
		_ = ctx.Connection.SendCallback("onUpChaSlotStackNum", float64(thing.ID), float64(thing.StackCount), float64(thing.CalculateSID()))
	}
	dropped, err := h.dungeonQuests.DropActive(ctx.Context, id, plan.Quests)
	if err != nil {
		h.logger.Error("quests of the last walk not dropped", zap.Int64("character_id", id), zap.Error(err))
	}
	for _, quest := range dropped {
		_ = ctx.Connection.SendCallback("onCancelQuest", map[string]interface{}{"flag": true, "qid": strconv.Itoa(quest)})
	}
	h.logger.Info("dungeon opened", zap.Int64("character_id", id), zap.Int("dungeon", plan.Group))
	return nil
}

func (h *Handler) showDungeon(connection *rtmp.Connection, characterID int64, mapID int) {
	plan, inside := dungeon.OnMap(mapID)
	if !inside || h.dungeonWalks == nil || connection == nil {
		return
	}
	walks, err := h.dungeonWalks.Walks(context.Background(), characterID, dungeon.RunTime)
	if err != nil {
		h.logger.Error("dungeon walk not read", zap.Int64("character_id", characterID), zap.Error(err))
		return
	}
	if _, open := walks[plan.Group]; open {
		return
	}
	ctx := &rtmp.RPCContext{Context: context.Background(), Connection: connection, CharacterID: strconv.FormatInt(characterID, 10)}
	_ = connection.SendCallback("onSystemSay", autotask.ErrNoWalk.Error())
	if err := h.goToEvent(ctx, characterID, homeMap); err != nil {
		h.logger.Warn("player left in a closed dungeon", zap.Int64("character_id", characterID), zap.Error(err))
	}
}

func (h *Handler) meetDungeonBoss(ctx *rtmp.RPCContext, npcID int, quiet bool) (bool, error) {
	plan, known := dungeon.WithBoss(npcID)
	if !known || h.dungeonWalks == nil {
		return false, nil
	}
	character, err := h.gamePlayer(ctx, "meetDungeonBoss")
	if err != nil {
		return true, err
	}
	err = h.startDungeonFight(ctx, character, plan, npcID)
	if err == nil || quiet {
		return true, nil
	}
	h.logger.Warn("dungeon fight refused", zap.Int64("character_id", character.ID), zap.Int("npc_id", npcID), zap.Error(err))
	message := dungeonRefusal(err)
	if text, ok := hallMessages[err]; ok {
		message = text
	}
	return true, ctx.Connection.SendCallback("onSystemSay", message)
}

func (h *Handler) startDungeonFight(ctx *rtmp.RPCContext, character *domainchar.Character, plan dungeon.Plan, npcID int) error {
	boss := h.gameData.GetNPC(npcID)
	mapID, _ := ctx.Connection.GetSceneInfo()
	switch {
	case boss == nil:
		return pkgerrors.ErrNotFound
	case ctx.Connection.IsInBattle():
		return pkgerrors.ErrInBattle
	case int(boss.PosMapID) != mapID || !h.mazeTravel.NearPoint(ctx, character.ID, int(boss.PosX), int(boss.PosY)):
		return errMirageFar
	case character.CurrentHP <= 0:
		return errMirageDead
	}
	troop := appcombat.NPCTroop(h.gameData, npcID)
	creatures := make(map[int]bool, len(troop))
	for _, member := range troop {
		creatures[member.ID] = true
	}
	roster, err := h.dungeonRoster(ctx, character, mapID)
	if err != nil {
		return err
	}
	if wanted, err := h.partyHunts(ctx.Context, roster, plan, creatures); err != nil || !wanted {
		if err != nil {
			return err
		}
		return ctx.Connection.SendCallback("onNpcMsg", npcID, boss.OnServiceText)
	}
	battle, err := h.combatService.StartPVEBattleWithRoster(context.Background(), roster, mapID, ctx.Connection.GetChannelID(), troop, ctx.Connection.IsPlayerInFront())
	if err != nil {
		return err
	}
	battle.OnEnded = func(winner combatdomain.Side) {
		if winner == combatdomain.SidePlayer {
			h.payDungeonFight(roster, plan, npcID)
		}
	}
	for _, id := range roster {
		if caller := h.callerOf(id); caller != nil {
			h.openMenuBattle(caller, id, battle)
		}
	}
	return nil
}

func (h *Handler) partyHunts(ctx context.Context, roster []int64, plan dungeon.Plan, creatures map[int]bool) (bool, error) {
	for _, id := range roster {
		if wanted, err := h.dungeonQuests.StillHunts(ctx, id, plan.Quests, creatures); err != nil || wanted {
			return wanted, err
		}
	}
	return false, nil
}

func (h *Handler) dungeonRoster(ctx *rtmp.RPCContext, character *domainchar.Character, mapID int) ([]int64, error) {
	leader, team, err := h.eventTeam(ctx.Context, character)
	if err != nil {
		return nil, err
	}
	if leader.ID != character.ID {
		if head := h.callerOf(leader.ID); head != nil {
			if leaderMap, _ := head.Connection.GetSceneInfo(); leaderMap == mapID {
				return nil, errHallLeader
			}
		}
		return []int64{character.ID}, nil
	}
	roster := []int64{character.ID}
	for _, id := range team {
		if id != character.ID && h.canJoinDungeonFight(ctx, id, mapID) {
			roster = append(roster, id)
		}
	}
	return roster, nil
}

func (h *Handler) canJoinDungeonFight(ctx *rtmp.RPCContext, id int64, mapID int) bool {
	caller := h.callerOf(id)
	if caller == nil || caller.Connection.IsInBattle() || caller.Connection.GetChannelID() != ctx.Connection.GetChannelID() {
		return false
	}
	if memberMap, _ := caller.Connection.GetSceneInfo(); memberMap != mapID {
		return false
	}
	member, err := h.characterRepo.FindByID(ctx.Context, id)
	return err == nil && member.CurrentHP > 0
}

func (h *Handler) payDungeonFight(roster []int64, plan dungeon.Plan, npcID int) {
	for _, id := range roster {
		caller := h.callerOf(id)
		if caller == nil {
			h.logger.Warn("dungeon prize not given, player is away", zap.Int64("character_id", id), zap.Int("npc_id", npcID))
			continue
		}
		share, err := h.dungeonWalks.WinWalkFight(caller.Context, id, plan.Group, npcID, dungeon.RunTime)
		if err != nil {
			h.logger.Error("dungeon fight not recorded", zap.Int64("character_id", id), zap.Int("npc_id", npcID), zap.Error(err))
			continue
		}
		if share > 0 {
			h.giveMazeExp(caller, id, share)
		}
	}
}
