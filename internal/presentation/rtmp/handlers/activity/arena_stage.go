// What players see of "Võ Đài Đông Huyền": the button that turns from sign-up to entry, the score board in the arena,
// the news about the special invaders, and the end. The board reads both scores from the callback DFUpdate.
package activity

import (
	"context"
	"fmt"
	"slices"
	"time"

	"mcgame-server/internal/application/dongxuan"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	arenaBoard    = 2
	arenaHidden   = 0
	arenaSignUp   = 1
	arenaEntry    = 2
	arenaTopLevel = 999
)

var arenaSides = [3]string{"", "đội đỏ", "đội xanh"}

type arenaStage struct{ raidStage }

func (s arenaStage) Opened() {
	s.rtmpServer.BroadcastToAll("onSystemMidMsg", eventplan.Fill(eventplan.Arena, "Võ Đài Đông Huyền bắt đầu: Kẻ Xâm Lược đã đến, {+10}-{close} hãy vào võ đài tiêu diệt chúng!"))
}

func (h *Handler) runArenaClock(ctx context.Context) {
	ticker := time.NewTicker(time.Second)
	defer ticker.Stop()
	last := dongxuan.PhaseAt(time.Now())
	for {
		select {
		case <-ctx.Done():
			return
		case now := <-ticker.C:
			if phase := dongxuan.PhaseAt(now); phase != last {
				if last == dongxuan.SignUp && phase == dongxuan.Closed {
					h.returnArenaFees(ctx, dongxuan.Day(now))
				}
				h.arenaPhase(phase)
				last = phase
			}
		}
	}
}

func (h *Handler) arenaPhase(phase dongxuan.Phase) {
	for _, id := range h.raidViewers.online(h.isOnline) {
		if caller := h.callerOf(id); caller != nil {
			h.showArenaIcon(caller.Connection, id)
		}
	}
	h.rtmpServer.BroadcastToAll("onStartDXDRegister", map[string]interface{}{
		"canRegister": phase == dongxuan.SignUp, "minLevel": dongxuan.MinLevel, "maxLevel": arenaTopLevel,
	})
	switch phase {
	case dongxuan.SignUp:
		h.rtmpServer.BroadcastToAll("onSystemMidMsg", eventplan.Fill(eventplan.Arena, "Võ Đài Đông Huyền đã mở báo danh, {+10} bắt đầu, từ cấp 50"))
	case dongxuan.Closed:
		h.endArena()
	}
}

func (h *Handler) isOnline(id string) bool { return h.rtmpServer.GetConnectionByCharacterID(id) != nil }

func (h *Handler) showArenaIcon(connection *rtmp.Connection, characterID int64) {
	flag := arenaSignUp
	switch {
	case dongxuan.PhaseAt(time.Now()) == dongxuan.Closed:
		flag = arenaHidden
	case h.arena.SideOf(characterID) != 0:
		flag = arenaEntry
	}
	_ = connection.SendCallback("updateActivityState", map[string]interface{}{"id": dongxuan.ActivityID, "flag": flag, "sortType": dongxuan.ActivityID})
}

func (h *Handler) showArena(ctx context.Context, connection *rtmp.Connection, characterID int64, mapID int) {
	if h.arena == nil || connection == nil {
		return
	}
	if inside := slices.Contains(dongxuan.Maps[dongxuan.Red:], mapID); inside {
		h.enterArenaView(ctx, connection, characterID, mapID)
		return
	}
	if dongxuan.PhaseAt(time.Now()) == dongxuan.Closed {
		return
	}
	h.restoreArenaTicket(ctx, characterID)
	h.showArenaIcon(connection, characterID)
	if h.arena.SideOf(characterID) != 0 {
		_ = connection.SendCallback("DFUpdate", map[string]interface{}{"visible": false})
	}
}

func (h *Handler) enterArenaView(ctx context.Context, connection *rtmp.Connection, characterID int64, mapID int) {
	h.restoreArenaTicket(ctx, characterID)
	side := h.arena.SideOf(characterID)
	if dongxuan.PhaseAt(time.Now()) == dongxuan.Fighting && side != 0 && dongxuan.Maps[side] == mapID {
		h.sendArenaScores()
		return
	}
	caller := h.callerOf(characterID)
	if caller == nil {
		return
	}
	if err := h.goToEvent(caller, characterID, homeMap); err != nil {
		h.logger.Warn("player left in the arena", zap.Int64("character_id", characterID), zap.Error(err))
	}
}

func (h *Handler) sendArenaScores() {
	red, blue, standings := h.arena.Scores()
	left := h.arena.Left().Milliseconds()
	for _, standing := range standings {
		h.tellOnMap([]int64{standing.ID}, dongxuan.Maps[standing.Side], "DFUpdate", map[string]interface{}{
			"visible": true, "style": arenaBoard, "nextRound": left, "score": standing.Score,
			"leagueScore": map[string]interface{}{"redS": red, "blueS": blue},
		})
	}
}

func (h *Handler) tellArenaNews(npc int, result dongxuan.Outcome, leaderID int64) {
	own, other := arenaSides[result.Side], arenaSides[dongxuan.Red+dongxuan.Blue-result.Side]
	leader := ""
	if character, err := h.characterRepo.FindByID(context.Background(), leaderID); err == nil {
		leader = character.Name
	}
	news := map[int]string{
		dongxuan.Doubling: fmt.Sprintf("%s hạ Kẻ Xâm Lược Lam đặc biệt, nhóm được nhân đôi điểm đội trong 6 phút", leader),
		dongxuan.Rousing:  fmt.Sprintf("%s giúp %s tăng 15%% tấn công trong 5 phút", leader, own),
		dongxuan.Triple:   fmt.Sprintf("%s mang về cho %s 3 điểm", leader, own),
		dongxuan.Locking:  fmt.Sprintf("%s khiến %s không thể tấn công Kẻ Xâm Lược Tím và Cam trong 5 phút", leader, other),
		dongxuan.Slowing:  fmt.Sprintf("%s khiến %s bị giảm tốc độ trong 5 phút", leader, other),
	}
	summoned := map[int]string{
		dongxuan.Purple: "Kẻ Xâm Lược Tím đã xuất hiện ở võ đài của " + own + "!",
		dongxuan.Orange: "Kẻ Xâm Lược Cam đã xuất hiện ở võ đài của " + own + "!",
	}
	for _, message := range []string{news[npc], summoned[result.Summon]} {
		if message != "" {
			h.tellArena("onSystemSay", message)
		}
	}
}

func (h *Handler) tellArena(method string, payload interface{}) {
	_, _, standings := h.arena.Scores()
	for _, standing := range standings {
		h.tellOnMap([]int64{standing.ID}, dongxuan.Maps[standing.Side], method, payload)
	}
}

func (h *Handler) endArena() {
	red, blue, standings := h.arena.Scores()
	verdict := "hai đội hòa nhau"
	if red != blue {
		winner := dongxuan.Red
		if blue > red {
			winner = dongxuan.Blue
		}
		verdict = arenaSides[winner] + " chiến thắng"
	}
	h.rtmpServer.BroadcastToAll("onSystemMidMsg", fmt.Sprintf("Võ Đài Đông Huyền kết thúc, %s (%d - %d)", verdict, red, blue))
	for i, standing := range standings {
		h.tally.Count(standing.ID, "best.arena", 0, int64(standing.Score))
		caller := h.callerOf(standing.ID)
		if caller == nil {
			continue
		}
		_ = caller.Connection.SendCallback("DFUpdate", map[string]interface{}{"visible": false})
		_ = caller.Connection.SendCallback("onSystemSay", fmt.Sprintf("Điểm cá nhân của bạn: %d, hạng %d", standing.Score, i+1))
		if err := h.leaveEventMap(caller, dongxuan.Maps[standing.Side]); err != nil {
			h.logger.Warn("player not brought home from the arena", zap.Int64("character_id", standing.ID), zap.Error(err))
		}
	}
}
