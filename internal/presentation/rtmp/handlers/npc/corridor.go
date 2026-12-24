// Open-sourced by BaoLT

// The menus of the Endless Corridor: the gate in the city, and in each of its eight rooms the way on, the
// guard of the floor and the way home.
package npc

import (
	"fmt"

	"mcgame-server/internal/infrastructure/rtmp"
)

const (
	corridorPrefix    = "hlvt_"
	corridorWayFirst  = 2293
	corridorWayLast   = 2300
	corridorBossFirst = 2301
	corridorBossLast  = 2308
	corridorGate      = 2309
	corridorHomeFirst = 2310
	corridorHomeLast  = 2317
	eastCityMap       = 9
	oldCityMap        = 30
	corridorFirstMap  = 79
	corridorLastMap   = 86

	corridorGateText = `Chú ý:
1. Mỗi người đều có lịch sử vượt ải các tầng.
2. Cả nhóm sẽ dựa vào số tầng thấp nhất của thành viên vượt được.
3. Trong Hành Lang Vô Tận có thể tùy ý lập nhóm và khiêu chiến Boss chuyển dịch đến tầng kế tiếp, dựa vào tầng thấp nhất của thành viên trong nhóm đã vượt.
4. Lần đầu vượt qua mỗi tầng sẽ nhận được phần thưởng, mỗi ngày nhận 1 lần.`
	corridorBossText = "Chú ý: đừng tin vào mắt mình\nTrong nhóm, quái giao chiến được\nquyết định bởi số tầng thấp nhất của\nthành viên vượt được! Trước khi giao\nchiến có thể xem thông tin BOSS ở mỗi tầng"
	corridorWayText  = "Nơi này không có điểm cuối cùng, lẽ nào chúng ta không thể thoát được sao? Đây nhất định là biểu tượng mà chưa ai tìm thấy..."
	corridorHomeText = "Không có manh mối, về Đông Huyền Thành tìm đội trưởng thương lượng"
)

type Corridor interface {
	CorridorProgress(ctx *rtmp.RPCContext) (climbed, next int, err error)
	EnterCorridor(ctx *rtmp.RPCContext, continued bool) error
	NextCorridorRoom(ctx *rtmp.RPCContext) error
	ShowCorridorGuard(ctx *rtmp.RPCContext) error
	FightCorridor(ctx *rtmp.RPCContext) error
	TakeCorridorAward(ctx *rtmp.RPCContext) error
}

func (h *Handler) SetCorridor(corridor Corridor) { h.corridor = corridor }

func isCorridorNPC(npcID int) bool { return npcID >= corridorWayFirst && npcID <= corridorHomeLast }

func corridorMenu(npcID, next int) eventMenu {
	switch {
	case npcID == corridorGate:
		return eventMenu{text: corridorGateText, options: [][2]string{
			{`Vào HLVT "Khởi Trình"`, "start"},
			{fmt.Sprintf("Đến: Tiến độ trước (Tầng %d)", next), "resume"},
			{"Xem tầng cao nhất có thể đến", "reachable"},
			{"Xem tầng cao nhất đã vượt", "cleared"},
			{"Nhận thưởng hằng ngày", "award"},
		}}
	case npcID <= corridorWayLast:
		return eventMenu{text: corridorWayText, options: [][2]string{{"Đến: HLVT tầng kế", "next"}, {"Ta muốn thám hiểm tầng nữa", "close"}}}
	case npcID <= corridorBossLast:
		return eventMenu{text: corridorBossText, options: [][2]string{
			{"Lại đây! Ta sẽ đá ngươi khỏi đây", "fight"},
			{"Cho ta biết ta đang đối mặt với ai?", "guard"},
			{"Ta muốn tiếp tục", "next"},
		}}
	}
	return eventMenu{text: corridorHomeText, options: [][2]string{
		{"Chuyển đến Đông Huyền Thành", "east_city"},
		{"Chuyển Đến Quyến Cố Thành", "old_city"},
		{"Vẫn còn 1 tầng nữa đấy", "close"},
	}}
}

func (h *Handler) showCorridorMenu(ctx *rtmp.RPCContext, npcID int) error {
	_, next, err := h.corridor.CorridorProgress(ctx)
	if err != nil {
		return err
	}
	menu := corridorMenu(npcID, next)
	name := "Hành Lang Vô Tận"
	if h.gameData != nil {
		if npc := h.gameData.GetNPC(npcID); npc != nil {
			name = npc.Name
		}
	}
	options := make([]map[string]interface{}, len(menu.options))
	for i, option := range menu.options {
		options[i] = map[string]interface{}{"label": option[0], "func": corridorPrefix + option[1]}
	}
	return ctx.Connection.SendCallbackSync("onList", npcID, name, menu.text, options)
}

func (h *Handler) chooseCorridor(ctx *rtmp.RPCContext, characterID int64, choice string) error {
	switch choice {
	case "start", "resume":
		return h.corridor.EnterCorridor(ctx, choice == "resume")
	case "next":
		return h.corridor.NextCorridorRoom(ctx)
	case "fight":
		return h.corridor.FightCorridor(ctx)
	case "guard":
		return h.corridor.ShowCorridorGuard(ctx)
	case "award":
		return h.corridor.TakeCorridorAward(ctx)
	case "reachable", "cleared":
		climbed, next, err := h.corridor.CorridorProgress(ctx)
		if err != nil {
			return err
		}
		if choice == "cleared" {
			return ctx.Connection.SendCallback("a", fmt.Sprintf("Tiến độ khiêu chiến : Tầng %d", climbed))
		}
		return ctx.Connection.SendCallback("a", fmt.Sprintf("Tiến độ nhóm khiêu chiến: Tầng %d", next))
	case "east_city":
		return h.leaveCorridor(ctx, characterID, eastCityMap)
	case "old_city":
		return h.leaveCorridor(ctx, characterID, oldCityMap)
	}
	return nil
}

func (h *Handler) leaveCorridor(ctx *rtmp.RPCContext, characterID int64, mapID int) error {
	if current, _ := ctx.Connection.GetSceneInfo(); current < corridorFirstMap || current > corridorLastMap || ctx.Connection.IsInBattle() {
		return nil
	}
	return h.teleportToMap(ctx, characterID, mapID)
}
