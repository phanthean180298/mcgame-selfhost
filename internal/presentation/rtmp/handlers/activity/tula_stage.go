// Open-sourced by BaoLT

// The clock of the battlefield talks to the players here. Each side starts and recovers at its own end of
// the map; standing on the own recovery ground restores HP.
package activity

import (
	"context"
	"strconv"

	"mcgame-server/internal/application/tula"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	tulaHealReach = 350
	fullHPShare   = 1
)

var (
	tulaStarts  = [3][2]int{{450, 760}, {450, 760}, {5640, 760}}
	tulaGrounds = [3][][2]int{nil, {{300, 1000}, {300, 2100}}, {{5950, 1000}, {5950, 2100}}}
)

type tulaStage struct{ *Handler }

func (h *Handler) goToTulaSide(ctx *rtmp.RPCContext, characterID int64, side int) error {
	return h.mazeTravel.MoveCharacter(ctx, characterID, tula.MapID, tulaStarts[side][0], tulaStarts[side][1])
}

func (h *Handler) tellTula(method string, payload interface{}) {
	h.tellOnMap(h.tula.Players(), tula.MapID, method, payload)
}

func (s tulaStage) onMap(characterID int64) *rtmp.Connection {
	connection := s.rtmpServer.GetConnectionByCharacterID(strconv.FormatInt(characterID, 10))
	if connection == nil || connection.IsInBattle() {
		return nil
	}
	if mapID, _ := connection.GetSceneInfo(); mapID != tula.MapID {
		return nil
	}
	return connection
}

func (s tulaStage) Phase(phase tula.Phase) {
	if phase == tula.Entry || phase == tula.Closed {
		s.rtmpServer.BroadcastToAll("updateActivityList", s.buildStartedActListPayload())
	}
	messages := map[tula.Phase]string{
		tula.Entry:   "Chiến Trường Tula đã mở cửa, {+30} chia phe và bắt đầu",
		tula.Playing: "Chiến Trường Tula bắt đầu",
	}
	if message, ok := messages[phase]; ok {
		s.rtmpServer.BroadcastToAll("onSystemMidMsg", eventplan.Fill(eventplan.Tula, message))
	}
}

func (s tulaStage) Start(sides map[int64]int) {
	for id, side := range sides {
		connection := s.onMap(id)
		if connection == nil {
			continue
		}
		ctx := &rtmp.RPCContext{Context: context.Background(), Connection: connection, CharacterID: strconv.FormatInt(id, 10)}
		if err := s.goToTulaSide(ctx, id, side); err != nil {
			s.logger.Warn("player not brought to the side", zap.Int64("character_id", id), zap.Error(err))
		}
	}
}

func (s tulaStage) Wave(players []int64, soldiers map[string]interface{}) {
	s.tellOnMap(players, tula.MapID, "onGetDotaRefreshNpc", soldiers)
}

func (s tulaStage) Sync(players []int64, changes map[string]interface{}) {
	s.tellOnMap(players, tula.MapID, "onDotaSynchroData", changes)
}

func (s tulaStage) Heal(sides map[int64]int) {
	for id, side := range sides {
		connection := s.onMap(id)
		if connection == nil {
			continue
		}
		character, err := s.characterRepo.FindByID(context.Background(), id)
		if err != nil {
			s.logger.Warn("player on the recovery ground not read", zap.Int64("character_id", id), zap.Error(err))
			continue
		}
		most, _ := s.itemService.EffectiveMax(context.Background(), character)
		if character.CurrentHP < most && onTulaGround(side, character.PosX, character.PosY) {
			s.changeMazeHP(context.Background(), connection, id, 1, fullHPShare)
		}
	}
}

func onTulaGround(side, x, y int) bool {
	for _, spot := range tulaGrounds[side] {
		dx, dy := spot[0]-x, spot[1]-y
		if dx*dx+dy*dy <= tulaHealReach*tulaHealReach {
			return true
		}
	}
	return false
}

func (s tulaStage) End(players []int64, result map[string]interface{}) {
	s.tellOnMap(players, tula.MapID, "onDotaGameEnd", result)
}

func (s tulaStage) Finish(day string, winner int, standings []tula.Standing) {
	for i, standing := range standings {
		side := s.tulaAwards.Loss
		if standing.Side == winner {
			side = s.tulaAwards.Win
		}
		s.saveTeamAward(side, standing.ID, day, i+1, standing.Score)
		s.saveTeamAward(s.tulaAwards.Rank, standing.ID, day, i+1, standing.Score)
	}
	s.rtmpServer.BroadcastToAll("onSystemMidMsg", "Chiến Trường Tula đã kết thúc, hãy nhận thưởng trong bảng sự kiện trước 23:59")
}

func (s tulaStage) SendHome(players []int64) {
	for _, id := range players {
		connection := s.onMap(id)
		if connection == nil {
			continue
		}
		ctx := &rtmp.RPCContext{Context: context.Background(), Connection: connection, CharacterID: strconv.FormatInt(id, 10)}
		if err := s.goToEvent(ctx, id, homeMap); err != nil {
			s.logger.Warn("player not brought home", zap.Int64("character_id", id), zap.Error(err))
		}
	}
}

func (h *Handler) LeaveTula(ctx *rtmp.RPCContext) error {
	return h.leaveEventMap(ctx, tula.MapID)
}
