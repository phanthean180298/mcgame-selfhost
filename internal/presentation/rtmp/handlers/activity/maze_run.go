// Open-sourced by BaoLT

// Walking through the maze: portals, events, battles and the end of a run. A step needs the player to
// stand at the portal. A lost battle takes a fifth of the HP of the player and the pet, as the texts say.
// Battles use the four maze monsters of the game data at the player's own level.
package activity

import (
	"context"
	"errors"
	"math"
	"math/rand/v2"
	"strconv"

	appactivity "mcgame-server/internal/application/activity"
	appcombat "mcgame-server/internal/application/combat"
	"mcgame-server/internal/application/maze"
	"mcgame-server/internal/application/mirage"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/predef"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	mazeFirstMap  = 2007
	mazeMapCount  = 3
	mazeGateID    = 900000
	mazeGateTID   = 38
	mazeGateRes   = 2020040000001
	mazeHPShare   = 5
	mazeQuizShare = 0.5
	homeMap       = 1
)

var mazeGateSpots = map[int][2]int{
	-maze.Columns: {710, 260}, -1: {380, 420}, 1: {1120, 410}, maze.Columns: {740, 730},
}

var mazeMonsters = map[maze.Event][]int{
	maze.EventMonsters: {1389, 1389},
	maze.EventElite:    {1390, 1390, 1390},
	maze.EventAmbush:   {1391, 1390, 1390},
	maze.EventBoss:     {1392, 1391, 1390},
}

func mazeMap(cell int) int { return mazeFirstMap + cell%mazeMapCount }

func isMazeMap(mapID int) bool { return mapID >= mazeFirstMap && mapID < mazeFirstMap+mazeMapCount }

func (h *Handler) ShowMazeGates(ctx context.Context, conn *rtmp.Connection, characterID int64, mapID int) {
	h.showTripleTown(conn, characterID, mapID)
	h.showGemPlaza(conn, characterID, mapID)
	h.showTula(conn, characterID, mapID)
	h.showMirage(conn, characterID, mapID)
	h.showDemonHall(conn, characterID, mapID)
	h.showDungeon(conn, characterID, mapID)
	h.showPassage(conn, characterID, mapID)
	h.showTreasureArena(conn, characterID, mapID)
	h.showRaid(conn, characterID, mapID)
	h.showArena(ctx, conn, characterID, mapID)
	h.showSiege(conn, characterID)
	h.showWorldBoss(conn, characterID, mapID)
	if h.maze == nil || conn == nil || !isMazeMap(mapID) {
		return
	}
	state, err := h.maze.Progress(ctx, characterID)
	if err != nil || !state.InRun() {
		return
	}
	gates := make([]interface{}, 0, 4)
	for _, cell := range maze.Neighbours(state.Run.Cell) {
		spot := mazeGateSpots[cell-state.Run.Cell]
		gates = append(gates, map[string]interface{}{
			"iData": map[string]interface{}{
				"id": mazeGateID + cell, "tid": mazeGateTID, "name": "Mê Trận", "posMapId": mapID,
				"posX": spot[0], "posY": spot[1], "posDir": 0, "layer": 0, "colorCode": 0, "brightCode": 0,
			},
			"tData": map[string]interface{}{
				"id": mazeGateTID, "kind": 20, "type": 3, "resCode": int64(mazeGateRes), "colorCode": 0, "brightCode": 0,
			},
		})
	}
	_ = conn.SendCallback("onCreateSceneItems", gates)
	_ = conn.SendCallback("updateMazeInfoData", mazeRunData(state))
	if state.Run.Pending != maze.EventNone {
		_ = conn.SendCallback("showMazeDiscPanel", map[string]interface{}{"type": int(state.Run.Pending)})
	}
}

func (h *Handler) moveInMaze(ctx *rtmp.RPCContext, characterID int64, cell int) error {
	x, y := h.mazeTravel.SafePoint(mazeMap(cell))
	return h.mazeTravel.MoveCharacter(ctx, characterID, mazeMap(cell), x, y)
}

func (h *Handler) EnterMaze(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.mazePlayer(ctx, "EnterMaze")
	if err != nil {
		return nil, err
	}
	h.payMazeAward(ctx, characterID)
	state, err := h.maze.Progress(ctx.Context, characterID)
	if err != nil {
		return nil, err
	}
	if !state.InRun() {
		character, err := h.characterRepo.FindByID(ctx.Context, characterID)
		if err != nil {
			return nil, err
		}
		state, err = h.maze.Enter(ctx.Context, characterID, character.Level)
		if err != nil {
			return h.refuseMaze(ctx, characterID, err)
		}
	}
	if err := h.moveInMaze(ctx, characterID, state.Run.Cell); err != nil {
		return nil, err
	}
	return true, nil
}

func (h *Handler) TakeMazeGate(ctx *rtmp.RPCContext, characterID int64, mapID, gateID int) (bool, error) {
	if h.mirage != nil && mirage.IsGate(gateID) {
		return true, h.takeMirageGate(ctx, characterID, mapID, gateID)
	}
	cell := gateID - mazeGateID
	if h.maze == nil || cell < 0 || cell > maze.LastCell {
		return false, nil
	}
	state, err := h.maze.Progress(ctx.Context, characterID)
	if err != nil {
		return true, err
	}
	if !isMazeMap(mapID) || !state.InRun() {
		return true, pkgerrors.ErrInvalidTeleport
	}
	spot, known := mazeGateSpots[cell-state.Run.Cell]
	if !known || !h.mazeTravel.NearPoint(ctx, characterID, spot[0], spot[1]) {
		return true, pkgerrors.ErrInvalidTeleport
	}
	state, err = h.maze.Step(ctx.Context, characterID, cell)
	if err != nil {
		_, err = h.refuseMaze(ctx, characterID, err)
		return true, err
	}
	return true, h.afterMazeChange(ctx, characterID, state, true)
}

func (h *Handler) afterMazeChange(ctx *rtmp.RPCContext, characterID int64, state maze.State, moved bool) error {
	if state.InRun() {
		if moved {
			return h.moveInMaze(ctx, characterID, state.Run.Cell)
		}
		return nil
	}
	if state.Run.Finished {
		h.payMazeAward(ctx, characterID)
	} else {
		_ = ctx.Connection.SendCallback("onSystemSay", "Đã hết Lực Hành Động, khiêu chiến Mê Trận thất bại")
	}
	return h.leaveMazeMap(ctx, characterID)
}

func (h *Handler) leaveMazeMap(ctx *rtmp.RPCContext, characterID int64) error {
	_ = ctx.Connection.SendCallback("leaveMaze", true)
	x, y := h.mazeTravel.SafePoint(homeMap)
	return h.mazeTravel.MoveCharacter(ctx, characterID, homeMap, x, y)
}

func (h *Handler) MazeLeave(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.mazePlayer(ctx, "MazeLeave")
	if err != nil {
		return nil, err
	}
	if _, err := h.maze.Leave(ctx.Context, characterID); err != nil && !errors.Is(err, maze.ErrNotRunning) {
		return h.refuseMaze(ctx, characterID, err)
	}
	if mapID, _ := ctx.Connection.GetSceneInfo(); isMazeMap(mapID) {
		return true, h.leaveMazeMap(ctx, characterID)
	}
	return true, nil
}

func (h *Handler) MazeSkip(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.mazePlayer(ctx, "MazeSkip")
	if err != nil {
		return nil, err
	}
	state, err := h.maze.Skip(ctx.Context, characterID)
	if err != nil {
		return h.refuseMaze(ctx, characterID, err)
	}
	return mazeRunData(state), h.afterMazeChange(ctx, characterID, state, false)
}

func (h *Handler) MazeConfirm(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.mazePlayer(ctx, "MazeConfirm")
	if err != nil {
		return nil, err
	}
	state, event, err := h.maze.Confirm(ctx.Context, characterID, h.mazeQuestions())
	if err != nil {
		return h.refuseMaze(ctx, characterID, err)
	}
	switch {
	case event.IsBattle():
		return nil, h.startMazeBattle(ctx, characterID, event, state)
	case event == maze.EventQuiz:
		questions := map[string]interface{}{}
		for i, id := range state.Quiz.Questions {
			questions[strconv.Itoa(i)] = id
		}
		_ = ctx.Connection.SendCallback("showMazeQuestionPanel", map[string]interface{}{
			"question": questions, "answerNum": state.Quiz.Answered, "rightNum": state.Quiz.Right, "totalNum": len(state.Quiz.Questions),
		})
		return mazeRunData(state), nil
	case event == maze.EventHeal:
		h.changeMazeHP(ctx.Context, ctx.Connection, characterID, 1, mazeHPShare)
	case event == maze.EventTrap:
		h.changeMazeHP(ctx.Context, ctx.Connection, characterID, -1, mazeHPShare)
	}
	moved := event == maze.EventJump || event == maze.EventStartOrEnd
	return mazeRunData(state), h.afterMazeChange(ctx, characterID, state, moved)
}

func (h *Handler) mazeQuestions() []int {
	if h.gameData == nil {
		return nil
	}
	ids := h.gameData.AnswerIDs()
	rand.Shuffle(len(ids), func(i, j int) { ids[i], ids[j] = ids[j], ids[i] })
	return ids[:min(len(ids), maze.QuizLength)]
}

func (h *Handler) isRightInMaze(quiz *maze.Quiz, answer map[string]interface{}) bool {
	picked, isPick := answer["picked"].(string)
	if !isPick {
		right, _ := parseIntArg(answer["rightNum"])
		return right > quiz.Right
	}
	if h.gameData == nil || quiz.Answered >= len(quiz.Questions) {
		return false
	}
	row := h.gameData.GetAnswer(quiz.Questions[quiz.Answered])
	return row != nil && picked != "" && row.R == picked
}

func (h *Handler) AnswerMazeQuestion(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.mazePlayer(ctx, "AnswerMazeQuestion")
	if err != nil {
		return nil, err
	}
	answer := map[string]interface{}{}
	if len(args) > 0 {
		answer, _ = args[len(args)-1].(map[string]interface{})
	}
	before, err := h.maze.Progress(ctx.Context, characterID)
	if err != nil || before.Quiz == nil {
		return nil, err
	}
	state, done, err := h.maze.Answer(ctx.Context, characterID, h.isRightInMaze(before.Quiz, answer))
	if err != nil {
		return h.refuseMaze(ctx, characterID, err)
	}
	if done == nil {
		return map[string]interface{}{"answerNum": state.Quiz.Answered, "rightNum": state.Quiz.Right, "totalNum": len(state.Quiz.Questions)}, nil
	}
	h.giveMazeExp(ctx, characterID, float64(done.Right)*mazeQuizShare)
	_ = ctx.Connection.SendCallback("updateMazeInfoData", mazeRunData(state))
	return nil, h.afterMazeChange(ctx, characterID, state, false)
}

func (h *Handler) startMazeBattle(ctx *rtmp.RPCContext, characterID int64, event maze.Event, state maze.State) error {
	if h.combatService == nil || h.gameData == nil {
		return pkgerrors.ErrSystemError
	}
	character, err := h.characterRepo.FindByID(ctx.Context, characterID)
	if err != nil {
		return err
	}
	if character.CurrentHP <= 0 {
		_ = ctx.Connection.SendCallback("onSystemSay", "Hãy hồi phục HP trước khi chiến đấu")
		return h.showMazeEvent(ctx.Connection, event)
	}
	enemies := make([]appcombat.NPCTemplateData, 0, 3)
	for i, id := range mazeMonsters[event] {
		creature := h.gameData.GetCreature(id)
		if creature == nil {
			continue
		}
		enemy := appcombat.CalculateCreatureStats(creature, character.Level)
		enemy.ID, enemy.Name = id, plainMonsterName(enemy.Name)
		if event == maze.EventBoss && i == 0 {
			enemy.BossFlag = 1
		}
		enemies = append(enemies, enemy)
	}
	connection := ctx.Connection
	battle, err := h.combatService.StartPVEBattleWithMultipleEnemies(context.Background(), characterID, 0, connection.GetChannelID(), enemies, connection.IsPlayerInFront())
	if err != nil {
		return err
	}
	for _, blessing := range state.Buffs {
		blessMazeTeam(battle, blessing)
	}
	battle.OnEnded = func(winner combatdomain.Side) {
		h.mazeBattleEnded(connection, characterID, winner == combatdomain.SidePlayer)
	}
	h.openMenuBattle(ctx, characterID, battle)
	return nil
}

func blessMazeTeam(battle *combatdomain.Battle, blessing int) {
	raise := func(value *int) { *value += *value / mazeHPShare }
	for _, fighter := range battle.Participants {
		if fighter == nil || fighter.Side != combatdomain.SidePlayer {
			continue
		}
		switch blessing {
		case maze.BlessAttack:
			raise(&fighter.Attack)
			raise(&fighter.MagicAttack)
		case maze.BlessDefence:
			raise(&fighter.Defense)
			raise(&fighter.MagicDefense)
		case maze.BlessSpeed:
			raise(&fighter.Speed)
		case maze.BlessHealth:
			raise(&fighter.MaxHP)
		}
	}
}

func (h *Handler) showMazeEvent(conn *rtmp.Connection, event maze.Event) error {
	return conn.SendCallback("showMazeDiscPanel", map[string]interface{}{"type": int(event)})
}

func (h *Handler) mazeBattleEnded(conn *rtmp.Connection, characterID int64, won bool) {
	ctx := context.Background()
	state, err := h.maze.FinishBattle(ctx, characterID)
	if err != nil {
		h.logger.Error("maze battle not recorded", zap.Int64("character_id", characterID), zap.Error(err))
		return
	}
	if !won {
		h.changeMazeHP(ctx, conn, characterID, -1, mazeHPShare)
	}
	_ = conn.SendCallback("updateMazeInfoData", mazeRunData(state))
	if state.Run.Failed {
		_ = conn.SendCallback("onSystemSay", "Đã hết Lực Hành Động, khiêu chiến Mê Trận thất bại. Bấm Rời để ra ngoài.")
	}
}

func (h *Handler) MazeRecover(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.mazePlayer(ctx, "MazeRecover")
	if err != nil {
		return nil, err
	}
	state, err := h.maze.Heal(ctx.Context, characterID)
	if err != nil {
		return h.refuseMaze(ctx, characterID, err)
	}
	h.changeMazeHP(ctx.Context, ctx.Connection, characterID, 1, 1)
	_ = ctx.Connection.SendCallback("updateMazeInfoData", mazeRunData(state))
	return nil, nil
}

func shiftedHP(current, most, direction, share int) int {
	return min(max(current+direction*most/share, 1), most)
}

func (h *Handler) changeMazeHP(ctx context.Context, conn *rtmp.Connection, characterID int64, direction, share int) {
	character, err := h.characterRepo.FindByID(ctx, characterID)
	if err != nil {
		h.logger.Error("maze HP not changed", zap.Int64("character_id", characterID), zap.Error(err))
		return
	}
	most, _ := h.itemService.EffectiveMax(ctx, character)
	character.CurrentHP = shiftedHP(character.CurrentHP, most, direction, share)
	if err := h.characterRepo.Update(ctx, character); err != nil {
		h.logger.Error("maze HP not saved", zap.Int64("character_id", characterID), zap.Error(err))
		return
	}
	_ = conn.SendCallback("onUPP", map[string]interface{}{"currentHp": character.CurrentHP})
	if h.mazePets == nil {
		return
	}
	pet, err := h.mazePets.GetActivePetForRecovery(ctx, characterID)
	if err != nil || pet == nil {
		return
	}
	pet.CurrentHP = shiftedHP(pet.CurrentHP, pet.MaxHP, direction, share)
	if err := h.mazePets.Save(ctx, pet); err != nil {
		h.logger.Error("maze pet HP not saved", zap.Int64("pet_id", pet.ID), zap.Error(err))
		return
	}
	_ = conn.SendCallback("onUpdatePet", float64(pet.ID), "currentHp", strconv.Itoa(pet.CurrentHP))
}

func baseExp(level int) int64 {
	return int64(predef.BasicGetExp[min(max(level, 0), len(predef.BasicGetExp)-1)])
}

func (h *Handler) giveMazeExp(ctx *rtmp.RPCContext, characterID int64, rate float64) {
	character, err := h.characterRepo.FindByID(ctx.Context, characterID)
	if err != nil {
		h.logger.Error("maze experience not given", zap.Int64("character_id", characterID), zap.Error(err))
		return
	}
	amount := int64(math.Floor(float64(baseExp(character.Level)) * rate))
	if amount <= 0 {
		return
	}
	leveled := false
	if character.Level < domainchar.AutoLevelCap {
		leveled = character.GainExperience(amount)
	} else {
		character.Experience += amount
	}
	if err := h.characterRepo.Update(ctx.Context, character); err != nil {
		h.logger.Error("maze experience not saved", zap.Int64("character_id", characterID), zap.Int64("exp", amount), zap.Error(err))
		return
	}
	h.sendOfflineCharacterExpRefresh(ctx, character, leveled)
}

func (h *Handler) payMazeAward(ctx *rtmp.RPCContext, characterID int64) {
	state, err := h.maze.Progress(ctx.Context, characterID)
	if err != nil || state.Run == nil || !state.Run.Finished || state.Awarded {
		return
	}
	free, err := h.itemService.GetBagRemainingSlots(ctx.Context, characterID)
	if err != nil || free < len(maze.AwardFor(state.Run.Chest).Items) {
		_ = ctx.Connection.SendCallback("onSystemSay", "Túi đồ cần còn 3 ô trống. Dọn túi rồi mở lại bảng Mê Trận để nhận rương.")
		return
	}
	if badge := maze.AwardFor(state.Run.Chest).Medal; badge > 0 && h.badges != nil {
		if room, err := h.badges.HasRoom(ctx.Context, characterID, badge); err != nil || !room {
			_ = ctx.Connection.SendCallback("onSystemSay", "Túi ấn chương đã đầy. Dọn túi rồi mở lại bảng Mê Trận để nhận rương.")
			return
		}
	}
	award, _, err := h.maze.TakeAward(ctx.Context, characterID)
	if err != nil {
		h.logger.Error("maze reward not taken", zap.Int64("character_id", characterID), zap.Error(err))
		return
	}
	h.recordDiary(ctx.Context, characterID, appactivity.DiaryMaze)
	h.giveMazeExp(ctx, characterID, award.ExpRate)
	h.giveMazeBadge(ctx, characterID, award.Medal)
	for _, item := range award.Items {
		added, err := h.itemService.AddItemWithBind(ctx.Context, characterID, item.ID, domainitem.ItemTypeConsumable, item.Count, true)
		if err != nil {
			h.logger.Error("maze reward not given", zap.Int64("character_id", characterID), zap.Int("item_id", item.ID), zap.Int("count", item.Count), zap.Error(err))
			continue
		}
		h.sendPMGrantedItemCallbacks(ctx, characterID, added, "")
	}
}

func (h *Handler) giveMazeBadge(ctx *rtmp.RPCContext, characterID int64, badge int) {
	if badge <= 0 || h.badges == nil {
		return
	}
	slot, total, err := h.badges.AddMedalToBag(ctx.Context, characterID, badge, 1)
	if err != nil {
		h.logger.Error("maze badge not given", zap.Int64("character_id", characterID), zap.Int("medal_id", badge), zap.Error(err))
		return
	}
	_ = ctx.Connection.SendCallback("updateMedalInBag", map[string]interface{}{"i": slot, "t": badge, "n": total})
}
