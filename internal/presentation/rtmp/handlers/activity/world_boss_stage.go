// What the guests of the world boss see, and the end of the event: prizes are paid at once, so the button for taking
// items answers nothing more.
package activity

import (
	"context"
	"fmt"

	"mcgame-server/internal/application/trials"
	"mcgame-server/internal/application/worldboss"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/gamedata/predef"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

type bossStage struct{ *Handler }

func (h *Handler) StartWorldBoss(ctx context.Context) {
	h.worldBoss = worldboss.NewEvent(h.worldBossLife)
	go h.worldBoss.Run(ctx, bossStage{h})
}

func (h *Handler) worldBossLife() int64 {
	enemies := h.trialEnemies(trials.Floor{Level: worldboss.BossLevel, Boss: []int{worldboss.Hydra}})
	if len(enemies) == 0 {
		h.logger.Error("world boss not opened, its creature is missing", zap.Int("creature_id", worldboss.Hydra))
		return 0
	}
	return int64(enemies[0].Life) * worldboss.Lives
}

func (h *Handler) WorldBossOpen() bool { return h.worldBoss != nil && h.worldBoss.Open() }

func (h *Handler) showWorldBoss(connection *rtmp.Connection, characterID int64, mapID int) {
	if connection == nil || !h.WorldBossOpen() {
		return
	}
	if mapID != worldboss.MapID {
		if _, guest := h.worldBoss.ViewOf(characterID); guest {
			h.worldBoss.Leave(characterID)
			_ = connection.SendCallback("onClearWbView", false)
		}
		return
	}
	if h.worldBoss.IsInside(characterID) {
		h.sendBossView(connection, characterID)
		_ = connection.SendCallback("onShowWbTimer")
	}
}

func bossRanks(scores []worldboss.Score) []map[string]interface{} {
	rows := make([]map[string]interface{}, 0, len(scores))
	for _, score := range scores {
		rows = append(rows, map[string]interface{}{"name": score.Name, "score": score.Hurt})
	}
	return rows
}

func (h *Handler) sendBossView(connection *rtmp.Connection, characterID int64) {
	view, ok := h.worldBoss.ViewOf(characterID)
	if !ok {
		return
	}
	_ = connection.SendCallback("initWbView", int(view.Left.Seconds()), view.Auto, view.HP, view.MaxHP, view.Cheer,
		map[string]interface{}{"globalRank": bossRanks(view.Global)},
		map[string]interface{}{"classRank": bossRanks(view.Class), "myRank": view.ClassRank},
		view.Hurt, view.Online, nil)
}

func (s bossStage) Opened() {
	s.rtmpServer.BroadcastToAll("onClearWbView", false)
	s.rtmpServer.BroadcastToAll("onSystemMidMsg", eventplan.Fill(eventplan.WorldBoss, "Boss Thế Giới Hydra đã xuất hiện! Bấm nút Boss Thế Giới cạnh bản đồ nhỏ để tham gia, từ cấp 50, đến {close}."))
}

func (s bossStage) Closed(killed bool, results []worldboss.Result) {
	message := "Hết giờ, Boss Thế Giới Hydra đã rời đi."
	if killed {
		message = "Boss Thế Giới Hydra đã bị đánh bại!"
	}
	s.rtmpServer.BroadcastToAll("onSystemMidMsg", message)
	s.rtmpServer.BroadcastToAll("onClearWbView", true)
	first := ""
	if len(results) > 0 {
		first = results[0].Name
	}
	for _, result := range results {
		s.payBossRank(result, first)
	}
}

func (h *Handler) payBossRank(result worldboss.Result, first string) {
	caller := h.callerOf(result.ID)
	if caller == nil {
		h.logger.Warn("world boss prize not given, player is away", zap.Int64("character_id", result.ID), zap.Int("rank", result.Rank))
		return
	}
	character, err := h.characterRepo.FindByID(caller.Context, result.ID)
	if err != nil {
		h.logger.Error("world boss prize not given", zap.Int64("character_id", result.ID), zap.Error(err))
		return
	}
	level := min(max(character.Level, 0), len(predef.BasicGetMoney)-1)
	money := int64(float64(predef.BasicGetMoney[level]) * result.Money)
	character.MoneyBind += money
	if err := h.characterRepo.Update(caller.Context, character); err != nil {
		h.logger.Error("world boss money not saved", zap.Int64("character_id", result.ID), zap.Error(err))
		money = 0
	} else {
		_ = caller.Connection.SendCallback("onUPP", map[string]interface{}{"moneyBind": character.MoneyBind})
	}
	h.giveMazeExp(caller, result.ID, result.Exp)
	_ = caller.Connection.SendCallback("onUpdateWbResult", map[string]interface{}{
		"award": []interface{}{}, "rank1": result.Rank, "rank2": result.ClassRank, "hurt": result.Hurt, "money": money,
		"exp": fmt.Sprintf("%.0f", float64(baseExp(character.Level))*result.Exp), "luckyNum": 0, "name": first,
	})
}

func (h *Handler) TakeWorldBossAward(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	return nil, nil
}
