// Open-sourced by BaoLT

// The clock of the stone event talks to the players here, and the menu of the hall is answered here.
package activity

import (
	"context"
	"strconv"
	"time"

	"mcgame-server/internal/application/gemplaza"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type plazaStage struct{ *Handler }

func (h *Handler) tellOnMap(members []int64, mapID int, method string, payload interface{}) {
	for _, id := range members {
		connection := h.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(id, 10))
		if connection == nil {
			continue
		}
		if current, _ := connection.GetSceneInfo(); current == mapID {
			_ = connection.SendCallback(method, payload)
		}
	}
}

func (s plazaStage) Phase(phase gemplaza.Phase) {
	if phase == gemplaza.Hall || phase == gemplaza.Closed {
		s.rtmpServer.BroadcastToAll("updateActivityList", s.buildStartedActListPayload())
	}
	messages := map[gemplaza.Phase]string{
		gemplaza.Hall:     "Đại sảnh Quảng Trường Kỳ Thạch đã mở, {+20} vào khu vực thi đấu",
		gemplaza.Entry:    "Hãy gặp Kỳ Thạch Đáng Yêu ở đại sảnh để vào khu vực thi đấu, {+30} bắt đầu",
		gemplaza.Playing:  "Sự kiện Quảng Trường Kỳ Thạch bắt đầu",
		gemplaza.Finished: "Sự kiện Quảng Trường Kỳ Thạch đã kết thúc, hãy nhận thưởng trước 23:59",
	}
	if message, ok := messages[phase]; ok {
		s.rtmpServer.BroadcastToAll("onSystemMidMsg", eventplan.Fill(eventplan.GemPlaza, message))
	}
}

func (s plazaStage) Roll(members []int64, pre []interface{}) {
	s.plazaRolled.Store(time.Now().Unix())
	s.tellPlaza(members, "onHulaPop", map[string]interface{}{"pre": pre})
}

func (s plazaStage) Finish(day string, standings []gemplaza.Standing) {
	for i, standing := range standings {
		for _, member := range standing.Members {
			s.saveTeamAward(s.plazaAwards, member.ID, day, i+1, standing.Score)
			s.tally.Count(member.ID, "best.plaza", 0, int64(standing.Score))
			s.tally.Count(member.ID, "best.combo", 0, int64(standing.Combo))
			if i == 0 {
				s.tally.Count(member.ID, "plaza_first", 0, 1)
			}
		}
	}
}

func (s plazaStage) SendHome() {
	for _, standing := range s.plaza.Rank() {
		for _, member := range standing.Members {
			connection := s.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(member.ID, 10))
			if connection == nil || connection.IsInBattle() {
				continue
			}
			if mapID, _ := connection.GetSceneInfo(); mapID != gemplaza.MapID {
				continue
			}
			ctx := &rtmp.RPCContext{Context: context.Background(), Connection: connection, CharacterID: strconv.FormatInt(member.ID, 10)}
			if err := s.goToEvent(ctx, member.ID, gemplaza.HallID); err != nil {
				s.logger.Warn("player not brought back to the hall", zap.Int64("character_id", member.ID), zap.Error(err))
			}
		}
	}
}

func (h *Handler) EnterGemPlaza(ctx *rtmp.RPCContext) error {
	character, err := h.gamePlayer(ctx, "EnterGemPlaza")
	if err != nil {
		return err
	}
	if _, err := h.enterPlaza(ctx, character, nil); err != nil {
		return h.refusePlaza(ctx, character.ID, err)
	}
	return nil
}

func (h *Handler) TakeGemPlazaAward(ctx *rtmp.RPCContext) error {
	return h.teamAwardMenu(ctx, h.plazaAwards)
}

func (h *Handler) LeaveGemPlaza(ctx *rtmp.RPCContext) error {
	mapID, _ := ctx.Connection.GetSceneInfo()
	if mapID == gemplaza.MapID || mapID == gemplaza.HallID {
		return h.leaveEventMap(ctx, mapID)
	}
	return nil
}
