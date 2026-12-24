// Open-sourced by BaoLT

// The clock of the elimination event talks to the players here, and the awards are given here.
package activity

import (
	"context"
	"strconv"
	"time"

	"mcgame-server/internal/application/trials"
	"mcgame-server/internal/application/tripletown"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type tripleStage struct{ *Handler }

func tripleFloor(kind, level int) trials.Floor {
	return trials.Floor{Level: level, Creatures: []int{tripleCreatures + kind - tripletown.Kinds[0]}}
}

func tripleRows(rows []tripletown.Row) []interface{} {
	list := make([]interface{}, len(rows))
	for i, row := range rows {
		list[i] = map[string]interface{}{
			"leaderId": strconv.FormatInt(row.Leader.ID, 10), "leader": row.Leader.Name,
			"member": len(row.Members), "score": row.Score,
		}
	}
	return list
}

func (h *Handler) tellTriple(members []int64, method string, payload interface{}) {
	for _, id := range members {
		connection := h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(id, 10))
		if connection == nil {
			continue
		}
		if mapID, _ := connection.GetSceneInfo(); mapID == tripletown.MapID {
			_ = connection.SendCallback(method, payload)
		}
	}
}

func (s tripleStage) Phase(phase tripletown.Phase) {
	if phase == tripletown.Entry || phase == tripletown.Closed {
		s.rtmpServer.BroadcastToAll("updateActivityList", s.buildStartedActListPayload())
	}
	messages := map[tripletown.Phase]string{
		tripletown.Entry:    "Sự kiện Tiêu trừ khoái lạc đã mở cửa, 13:00 bắt đầu",
		tripletown.Playing:  "Sự kiện Tiêu trừ khoái lạc bắt đầu",
		tripletown.Finished: "Sự kiện Tiêu trừ khoái lạc đã kết thúc, hãy nhận thưởng trước 23:59",
	}
	if message, ok := messages[phase]; ok {
		s.rtmpServer.BroadcastToAll("onSystemSay", message)
	}
}

func (s tripleStage) Steps(members []int64, steps []map[string]interface{}) {
	for _, step := range steps {
		s.tellTriple(members, "onTripleKill", step)
	}
}

func (s tripleStage) Rank(rows []tripletown.Row) {
	list := tripleRows(rows)
	for _, row := range rows {
		s.tellTriple(row.Members, "onSyncRankList", list)
	}
}

func (s tripleStage) Finish(day string, rows []tripletown.Row) {
	for i, row := range rows {
		for _, id := range row.Members {
			if err := s.tripleAwards.Put(context.Background(), id, day, i+1, row.Score); err != nil {
				s.logger.Error("elimination event award not saved", zap.Int64("character_id", id), zap.Int("rank", i+1), zap.Int("score", row.Score), zap.Error(err))
			}
		}
	}
}

func (h *Handler) takeTriple(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	day := time.Now().In(models.GameTimezone).Format(time.DateOnly)
	result, err := h.tripleAwards.Take(ctx.Context, character.ID, day)
	if err != nil {
		return nil, err
	}
	if h.grantGameItem(ctx, character.ID, result.Bag(), 1) == nil {
		return nil, nil
	}
	if err := h.tripleAwards.GiveBack(ctx.Context, character.ID, day); err != nil {
		h.logger.Error("elimination event award lost", zap.Int64("character_id", character.ID), zap.Int("item_id", result.Bag()), zap.Error(err))
	}
	return nil, nil
}

func (h *Handler) TakeTripleAward(ctx *rtmp.RPCContext) error {
	_, err := h.fairHandler("tripleTownTakeAward", func(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
		if _, err := h.takeTriple(ctx, character, args); err != nil {
			return nil, h.refuseTriple(ctx, character.ID, err)
		}
		return nil, nil
	})(ctx, nil)
	return err
}

func (h *Handler) LeaveTripleTown(ctx *rtmp.RPCContext) error {
	_, characterID, err := h.characterID(ctx, "LeaveTripleTown")
	if err != nil {
		return err
	}
	if err := h.onTripleMap(ctx); err != nil {
		return err
	}
	x, y := h.mazeTravel.SafePoint(homeMap)
	return h.mazeTravel.MoveCharacter(ctx, characterID, homeMap, x, y)
}
