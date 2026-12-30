// Everything in a dungeon that is not a fight: gates, the five doors of Lục Tiên Cảnh, things to pick up, places to touch and the
// examiners. The questions of the examiners are those of the maze; the original questions are lost.
package activity

import (
	"context"
	"errors"
	"math/rand/v2"
	"slices"

	"mcgame-server/internal/application/autotask"
	"mcgame-server/internal/application/dungeon"
	"mcgame-server/internal/application/mirage"
	domainchar "mcgame-server/internal/domain/character"
	domainquest "mcgame-server/internal/domain/quest"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	dungeonAnswerFunc = "team_event_dungeon_answer_"
	dungeonNotNeeded  = "Hiện giờ ngươi chưa cần tới thứ này"
	dungeonTaken      = "Chỗ này đã lấy rồi, hãy tìm chỗ khác"
	dungeonBehind     = "Hãy đánh bại kẻ canh giữ trước"
	dungeonWrongDoor  = "Chìa khóa không khớp với cánh cổng này, hãy thử cổng khác"
	dungeonGateShut   = "Cổng chưa mở, hãy hoàn thành nhiệm vụ của tầng này trước"
	dungeonRight      = "Trả lời đúng!"
	dungeonWrong      = "Trả lời sai rồi, hãy thử câu khác"
)

type questPusher interface {
	PushQuestProgress(ctx *rtmp.RPCContext, charID int64)
}

type dungeonQuestion struct{ thing, answer int }

func (h *Handler) showDungeonThings(connection *rtmp.Connection, plan dungeon.Plan, mapID int) {
	for _, thing := range plan.Things() {
		if thing.InData() || thing.Map != mapID {
			continue
		}
		view := h.mirageView(mirage.Thing{ID: thing.ID, NPC: thing.NPC, X: thing.X, Y: thing.Y})
		if view == nil {
			continue
		}
		if thing.Name != "" {
			view["name"] = thing.Name
		}
		_ = connection.SendCallback("onNpcOn", view)
	}
}

func (h *Handler) placeOf(thing dungeon.Thing) dungeon.Thing {
	if !thing.InData() || h.gameData == nil {
		return thing
	}
	if npc := h.gameData.GetNPC(thing.NPC); npc != nil {
		thing.Map, thing.X, thing.Y = int(npc.PosMapID), int(npc.PosX), int(npc.PosY)
	}
	return thing
}

func (h *Handler) useDungeonThing(ctx *rtmp.RPCContext, character *domainchar.Character, plan dungeon.Plan, thing dungeon.Thing) error {
	mapID, _ := ctx.Connection.GetSceneInfo()
	if ctx.Connection.IsInBattle() {
		return pkgerrors.ErrInBattle
	}
	if thing.Map != mapID || !h.mazeTravel.NearPoint(ctx, character.ID, thing.X, thing.Y) {
		return errMirageFar
	}
	if thing.Kind == dungeon.Gate && !slices.Contains(plan.Maps, thing.To) {
		return h.leadThroughDungeonGate(ctx, character.ID, plan, thing)
	}
	walks, err := h.dungeonWalks.Walks(ctx.Context, character.ID, dungeon.RunTime)
	if err != nil {
		return err
	}
	began, isOpen := walks[plan.Group]
	if !isOpen {
		return autotask.ErrNoWalk
	}
	switch thing.Kind {
	case dungeon.Gate, dungeon.Door:
		return h.takeDungeonGate(ctx, character.ID, plan, thing, thing.Kind == dungeon.Gate || plan.RightDoor(began) == thing.ID)
	case dungeon.Gift:
		return h.takeDungeonThing(ctx, character.ID, plan, thing, domainquest.ObjectiveCollectItem, thing.Item)
	case dungeon.Touch:
		return h.takeDungeonThing(ctx, character.ID, plan, thing, domainquest.ObjectiveExploreArea, thing.NPC)
	case dungeon.Examiner:
		return h.askInDungeon(ctx, character.ID, plan, thing)
	}
	return nil
}

var errDungeonGateShut = errors.New(dungeonGateShut)

func (h *Handler) mayPassDungeonGate(ctx context.Context, id int64, thing dungeon.Thing) error {
	if thing.After <= 0 {
		return nil
	}
	done, err := h.dungeonQuests.GetCompletedQuestIDs(ctx, id)
	if err == nil && !slices.Contains(done, thing.After) {
		err = errDungeonGateShut
	}
	return err
}

func (h *Handler) leadThroughDungeonGate(ctx *rtmp.RPCContext, id int64, plan dungeon.Plan, thing dungeon.Thing) error {
	team := h.followersOf(ctx, id)
	if err := h.goToEvent(ctx, id, thing.To); err != nil {
		return err
	}
	h.bring(ctx, team, func(caller *rtmp.RPCContext, member *domainchar.Character) error {
		if slices.Contains(plan.Maps, thing.To) {
			walks, err := h.dungeonWalks.Walks(ctx.Context, member.ID, dungeon.RunTime)
			if err != nil {
				return err
			}
			if _, isOpen := walks[plan.Group]; !isOpen {
				return autotask.ErrNoWalk
			}
			if err := h.mayPassDungeonGate(ctx.Context, member.ID, thing); err != nil {
				return err
			}
		}
		return h.goToEvent(caller, member.ID, thing.To)
	}, func(caller *rtmp.RPCContext, err error) {
		h.logger.Info("member not taken through the gate", zap.String("character_id", caller.CharacterID), zap.Error(err))
		if errors.Is(err, errDungeonGateShut) || errors.Is(err, autotask.ErrNoWalk) {
			_ = caller.Connection.SendCallback("onSystemSay", err.Error())
		}
	})
	return nil
}

func (h *Handler) takeDungeonGate(ctx *rtmp.RPCContext, id int64, plan dungeon.Plan, thing dungeon.Thing, isRight bool) error {
	err := h.mayPassDungeonGate(ctx.Context, id, thing)
	if errors.Is(err, errDungeonGateShut) {
		return ctx.Connection.SendCallback("onSystemSay", dungeonGateShut)
	}
	if err != nil {
		return err
	}
	if !isRight && !h.spendMasterKey(ctx, id) {
		return ctx.Connection.SendCallback("onSystemSay", dungeonWrongDoor)
	}
	return h.leadThroughDungeonGate(ctx, id, plan, thing)
}

func (h *Handler) spendMasterKey(ctx *rtmp.RPCContext, id int64) bool {
	if h.itemService == nil {
		return false
	}
	spent, err := h.itemService.ConsumeCarriedItemsByTemplateID(ctx.Context, id, dungeon.MasterKey(), 1)
	if err != nil {
		return false
	}
	h.sendSpentItems(ctx, spent)
	return true
}

func (h *Handler) takeDungeonThing(ctx *rtmp.RPCContext, id int64, plan dungeon.Plan, thing dungeon.Thing, kind domainquest.ObjectiveType, target int) error {
	wanted, err := h.dungeonQuests.StillAsks(ctx.Context, id, plan.AllQuests(), kind, target)
	if err != nil {
		return err
	}
	if !wanted {
		return ctx.Connection.SendCallback("onSystemSay", dungeonNotNeeded)
	}
	if isGuarded, err := h.isGuarded(ctx.Context, []int64{id}, plan, thing); err != nil || isGuarded {
		if err != nil {
			return err
		}
		return ctx.Connection.SendCallback("onSystemSay", dungeonBehind)
	}
	isFirst, err := h.dungeonWalks.TakeWalkThing(ctx.Context, id, plan.Group, thing.ID, dungeon.RunTime)
	if err != nil {
		return err
	}
	if !isFirst {
		return ctx.Connection.SendCallback("onSystemSay", dungeonTaken)
	}
	if kind == domainquest.ObjectiveCollectItem {
		h.giveGameItem(ctx, id, thing.Item, 1)
	} else if err := h.dungeonQuests.CountTouched(ctx.Context, id, thing.NPC); err != nil {
		return err
	}
	if thing.Done != "" {
		_ = ctx.Connection.SendCallback("onSystemSay", thing.Done)
	}
	h.pushDungeonQuests(ctx, id)
	return nil
}

func (h *Handler) isGuarded(ctx context.Context, roster []int64, plan dungeon.Plan, thing dungeon.Thing) (bool, error) {
	if thing.Behind == 0 {
		return false, nil
	}
	return h.partyHunts(ctx, roster, plan, map[int]bool{thing.Behind: true})
}

func (h *Handler) pushDungeonQuests(ctx *rtmp.RPCContext, id int64) {
	if h.questPusher != nil {
		h.questPusher.PushQuestProgress(ctx, id)
	}
}

func (h *Handler) askInDungeon(ctx *rtmp.RPCContext, id int64, plan dungeon.Plan, thing dungeon.Thing) error {
	wanted, err := h.dungeonQuests.StillAsks(ctx.Context, id, plan.AllQuests(), domainquest.ObjectiveCollectItem, thing.Item)
	if err != nil {
		return err
	}
	if !wanted {
		return ctx.Connection.SendCallback("onSystemSay", dungeonNotNeeded)
	}
	questions := h.gameData.AnswerIDs()
	if len(questions) == 0 {
		return pkgerrors.ErrNotFound
	}
	question := questions[rand.IntN(len(questions))]
	row, npc := h.gameData.GetAnswer(question), h.gameData.GetNPC(thing.NPC)
	if row == nil || npc == nil {
		return pkgerrors.ErrNotFound
	}
	h.dungeonQuiz.Store(id, dungeonQuestion{thing.ID, question})
	options := make([]map[string]interface{}, 0, 4)
	for _, option := range [][2]string{{"A", row.A}, {"B", row.B}, {"C", row.C}, {"D", row.D}} {
		if option[1] != "" {
			options = append(options, map[string]interface{}{"label": option[0] + ". " + option[1], "func": dungeonAnswerFunc + option[0]})
		}
	}
	return ctx.Connection.SendCallbackSync("onList", thing.NPC, npc.Name, row.T, options)
}

func (h *Handler) AnswerInDungeon(ctx *rtmp.RPCContext, letter string) error {
	character, err := h.gamePlayer(ctx, "AnswerInDungeon")
	if err != nil {
		return err
	}
	kept, asked := h.dungeonQuiz.LoadAndDelete(character.ID)
	if !asked || h.gameData == nil {
		return nil
	}
	question := kept.(dungeonQuestion)
	plan, thing, known := dungeon.ThingOf(question.thing)
	mapID, _ := ctx.Connection.GetSceneInfo()
	row := h.gameData.GetAnswer(question.answer)
	if !known || row == nil || h.placeOf(thing).Map != mapID {
		return nil
	}
	if row.R != letter {
		return ctx.Connection.SendCallback("onSystemSay", dungeonWrong)
	}
	wanted, err := h.dungeonQuests.StillAsks(ctx.Context, character.ID, plan.AllQuests(), domainquest.ObjectiveCollectItem, thing.Item)
	if err != nil || !wanted {
		return err
	}
	h.giveGameItem(ctx, character.ID, thing.Item, 1)
	h.pushDungeonQuests(ctx, character.ID)
	return ctx.Connection.SendCallback("onSystemSay", dungeonRight)
}

func (h *Handler) meetDungeonThing(ctx *rtmp.RPCContext, id int, quiet bool) (bool, error) {
	plan, thing, known := dungeon.ThingOf(id)
	if !known || h.dungeonWalks == nil || h.gameData == nil {
		return false, nil
	}
	if quiet && thing.Kind != dungeon.Fight {
		return !thing.InData(), nil
	}
	character, err := h.gamePlayer(ctx, "meetDungeonThing")
	if err != nil {
		return true, err
	}
	thing = h.placeOf(thing)
	if thing.Kind == dungeon.Fight {
		err = h.startDungeonFight(ctx, character, plan, thing)
	} else {
		err = h.useDungeonThing(ctx, character, plan, thing)
	}
	if errors.Is(err, errDungeonTalk) {
		return false, nil
	}
	if err == nil || quiet {
		return true, nil
	}
	h.logger.Warn("dungeon thing refused", zap.Int64("character_id", character.ID), zap.Int("thing", id), zap.Error(err))
	message := dungeonRefusal(err)
	if text, ok := hallMessages[err]; ok {
		message = text
	}
	return true, ctx.Connection.SendCallback("onSystemSay", message)
}
