// Open-sourced by BaoLT

// The clock of the elimination event talks to the players here, and the awards are given here.
package activity

import (
	"strconv"

	"mcgame-server/internal/application/trials"
	"mcgame-server/internal/application/tripletown"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/infrastructure/rtmp"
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
	h.tellOnMap(members, tripletown.MapID, method, payload)
}

func (s tripleStage) Phase(phase tripletown.Phase) {
	if phase == tripletown.Entry || phase == tripletown.Closed {
		s.rtmpServer.BroadcastToAll("updateActivityList", s.buildStartedActListPayload())
	}
	messages := map[tripletown.Phase]string{
		tripletown.Entry:    "Sự kiện Tiêu trừ khoái lạc đã mở cửa, {+30} bắt đầu",
		tripletown.Playing:  "Sự kiện Tiêu trừ khoái lạc bắt đầu",
		tripletown.Finished: "Sự kiện Tiêu trừ khoái lạc đã kết thúc, hãy nhận thưởng trước 23:59",
	}
	if message, ok := messages[phase]; ok {
		s.rtmpServer.BroadcastToAll("onSystemMidMsg", eventplan.Fill(eventplan.TripleTown, message))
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
			s.saveTeamAward(s.tripleAwards, id, day, i+1, row.Score)
		}
	}
}

func (h *Handler) takeTriple(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	return nil, h.takeTeamAward(ctx, character.ID, h.tripleAwards)
}

func (h *Handler) TakeTripleAward(ctx *rtmp.RPCContext) error {
	return h.teamAwardMenu(ctx, h.tripleAwards)
}

func (h *Handler) LeaveTripleTown(ctx *rtmp.RPCContext) error {
	return h.leaveEventMap(ctx, tripletown.MapID)
}
