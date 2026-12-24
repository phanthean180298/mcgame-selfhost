// Open-sourced by BaoLT

// The menus of the weekly team events: "Sứ Giả Tiêu Trừ" on the elimination map, "Kỳ Thạch Đáng Yêu" in the
// hall of the stone event, "Kỳ Thạch Bảo Bảo" at the end of the row and the two guards of the battlefield.
package npc

import "mcgame-server/internal/infrastructure/rtmp"

const (
	teamEventPrefix = "team_event_"
	tulaGuardText   = "Sau khi luyện tập, ta sẽ giúp ngươi trở về Đông Huyền Thành"
)

type TeamEvents interface {
	TakeTripleAward(ctx *rtmp.RPCContext) error
	LeaveTripleTown(ctx *rtmp.RPCContext) error
	EnterGemPlaza(ctx *rtmp.RPCContext) error
	TakeGemPlazaAward(ctx *rtmp.RPCContext) error
	LeaveGemPlaza(ctx *rtmp.RPCContext) error
	LeaveTula(ctx *rtmp.RPCContext) error
}

type eventMenu struct {
	name    string
	text    string
	options [][2]string
}

var eventMenus = map[int]eventMenu{
	2331: {"Sứ Giả Tiêu Trừ", "Chúc bạn chơi game vui vẻ. Nhớ đến gặp ta nhận thưởng sau khi kết thúc sự kiện nhé!",
		[][2]string{{"Nhận thưởng", "triple_award"}, {"Rời khỏi", "triple_leave"}}},
	2091: {"Kỳ Thạch Đáng Yêu", "Chúc bạn chơi game, nhớ đến nhận thưởng sau khi kết thúc sự kiện nhé!",
		[][2]string{{"Vào khu vực thi đấu", "plaza_enter"}, {"Nhận thưởng", "plaza_award"}, {"Rời khỏi", "plaza_leave"}}},
	2164: {"Sứ Giả Dịch Chuyển", tulaGuardText, [][2]string{{"Về thành", "tula_leave"}}},
	2165: {"Vệ Binh Dịch Chuyển", tulaGuardText, [][2]string{{"Về thành", "tula_leave"}}},
	2144: {"Kỳ Thạch Bảo Bảo", "Đừng để trái bóng đó đụng vào ta~", [][2]string{{"Rời khỏi", "plaza_leave"}}},
}

func (h *Handler) SetTeamEvents(events TeamEvents) {
	h.teamEvents = events
}

func (h *Handler) showEventMenu(ctx *rtmp.RPCContext, npcID int, menu eventMenu) error {
	options := make([]map[string]interface{}, len(menu.options))
	for i, option := range menu.options {
		options[i] = map[string]interface{}{"label": option[0], "func": teamEventPrefix + option[1]}
	}
	return ctx.Connection.SendCallbackSync("onList", npcID, menu.name, menu.text, options)
}

func (h *Handler) chooseEvent(ctx *rtmp.RPCContext, choice string) error {
	actions := map[string]func(*rtmp.RPCContext) error{
		"triple_award": h.teamEvents.TakeTripleAward,
		"triple_leave": h.teamEvents.LeaveTripleTown,
		"plaza_enter":  h.teamEvents.EnterGemPlaza,
		"plaza_award":  h.teamEvents.TakeGemPlazaAward,
		"plaza_leave":  h.teamEvents.LeaveGemPlaza,
		"tula_leave":   h.teamEvents.LeaveTula,
	}
	if action, ok := actions[choice]; ok {
		return action(ctx)
	}
	return nil
}
