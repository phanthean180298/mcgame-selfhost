// Open-sourced by BaoLT

// The menus of the weekly team events: "Sứ Giả Tiêu Trừ" on the elimination map, "Kỳ Thạch Đáng Yêu" in the
// hall of the stone event, "Kỳ Thạch Bảo Bảo" at the end of the row the two guards of the battlefield
// the messengers of the mirage and the guards of the arena.
package npc

import (
	"fmt"
	"strings"

	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/infrastructure/rtmp"
)

const (
	teamEventPrefix = "team_event_"
	dungeonAnswer   = "dungeon_answer_"
	mirageNPC       = 2071
	mirageGuide     = "Từ {open} hãy vào phòng chờ, {+30} bắt đầu. Đánh quái lấy chìa khóa và bùa, mở rương, tìm cổng lên từng tầng. 10 người đến tầng 20 sớm nhất nhận quà xếp hạng."
	tulaGuardText   = "Sau khi luyện tập, ta sẽ giúp ngươi trở về Đông Huyền Thành"
)

type TeamEvents interface {
	TakeTripleAward(ctx *rtmp.RPCContext) error
	LeaveTripleTown(ctx *rtmp.RPCContext) error
	EnterGemPlaza(ctx *rtmp.RPCContext) error
	TakeGemPlazaAward(ctx *rtmp.RPCContext) error
	LeaveGemPlaza(ctx *rtmp.RPCContext) error
	LeaveTula(ctx *rtmp.RPCContext) error
	EnterMirage(ctx *rtmp.RPCContext, room int) error
	StartMirageRace(ctx *rtmp.RPCContext) error
	TakeMirageAward(ctx *rtmp.RPCContext) error
	LeaveMirage(ctx *rtmp.RPCContext) error
	EnterDemonHall(ctx *rtmp.RPCContext) error
	LeaveDemonHall(ctx *rtmp.RPCContext) error
	SignUpArenaAtGuard(ctx *rtmp.RPCContext) error
	EnterArenaAtGuard(ctx *rtmp.RPCContext) error
	LeaveArena(ctx *rtmp.RPCContext) error
	EnterDungeon(ctx *rtmp.RPCContext) error
	ShowDungeonGuide(ctx *rtmp.RPCContext) error
	AnswerInDungeon(ctx *rtmp.RPCContext, letter string) error
	EnterPassage(ctx *rtmp.RPCContext) error
	ClimbPassage(ctx *rtmp.RPCContext) error
	ShowPassageGuide(ctx *rtmp.RPCContext) error
	EnterTreasureArena(ctx *rtmp.RPCContext) error
	ShowTreasureArenaGuide(ctx *rtmp.RPCContext) error
	ClickEventMonster(ctx *rtmp.RPCContext, characterID int64, id int) (bool, error)
}

type eventMenu struct {
	name    string
	text    string
	options [][2]string
	event   string
}

var mirageRoom = eventMenu{"Sứ Giả Dịch Chuyển Ảo Cảnh", "{+30} sự kiện sẽ bắt đầu, mọi người nhanh chóng chuẩn bị nhé!",
	[][2]string{{"Vào Ảo Cảnh", "mirage_start"}, {"Rời khỏi", "mirage_leave"}}, eventplan.Mirage}

var arenaExit = eventMenu{"Vệ Sĩ Gia Tộc", "Ngươi muốn rời võ đài sao?", [][2]string{{"Rời khỏi", "arena_leave"}}, ""}

var eventMenus = map[int]eventMenu{
	2331: {"Sứ Giả Tiêu Trừ", "Chúc bạn chơi game vui vẻ. Nhớ đến gặp ta nhận thưởng sau khi kết thúc sự kiện nhé!",
		[][2]string{{"Nhận thưởng", "triple_award"}, {"Rời khỏi", "triple_leave"}}, ""},
	2091: {"Kỳ Thạch Đáng Yêu", "Chúc bạn chơi game, nhớ đến nhận thưởng sau khi kết thúc sự kiện nhé!",
		[][2]string{{"Vào khu vực thi đấu", "plaza_enter"}, {"Nhận thưởng", "plaza_award"}, {"Rời khỏi", "plaza_leave"}}, ""},
	mirageNPC: {"Sứ Giả Ảo Cảnh", "Ngươi muốn gì?",
		[][2]string{{"Vào phòng chờ 1", "mirage_room1"}, {"Vào phòng chờ 2", "mirage_room2"}, {"Vào phòng chờ 3", "mirage_room3"},
			{"Nhận phần thưởng xếp hạng", "mirage_award"}, {"Hướng dẫn", "mirage_guide"}}, ""},
	2068: mirageRoom, 2069: mirageRoom, 2070: mirageRoom,
	2075: {"Sứ Giả Dịch Chuyển", "Hãy tin ta, ta nhất định sẽ giúp ngươi!",
		[][2]string{{"Nhận thưởng", "mirage_award"}, {"Rời khỏi", "mirage_leave"}}, ""},
	2164: {"Sứ Giả Dịch Chuyển", tulaGuardText, [][2]string{{"Về thành", "tula_leave"}}, ""},
	2165: {"Vệ Binh Dịch Chuyển", tulaGuardText, [][2]string{{"Về thành", "tula_leave"}}, ""},
	1778: {"Sứ Giả Ma Điện", "Rời khỏi rồi thì hôm nay không thể vào lại, ngươi chắc chứ?", [][2]string{{"Rời khỏi", "hall_leave"}}, ""},
	1799: {"Vệ Sĩ Gia Tộc", "Kẻ Xâm Lược tấn công võ đài vào {+10} {days}. Báo danh cần 300000 bạc, từ cấp 50.",
		[][2]string{{"Báo danh", "arena_sign"}, {"Vào võ đài", "arena_enter"}}, eventplan.Arena},
	1800: arenaExit, 1801: arenaExit,
	198:  dungeonGate("Sứ Giả Dịch Chuyển Đại Mạc", "Kho Báu Đại Mạc", 60, "Nghi Thức Thạch Bản"),
	1616: dungeonGate("Sứ Giả Dịch Chuyển Mê Huyễn", "Mê Huyễn Động", 50, "Hoa Mê Ảo"),
	969:  dungeonGate("Sứ Giả Dịch Chuyển Tiên Cảnh", "Lục Tiên Cảnh", 80, "Chìa Khóa Tiên Cảnh"),
	1559: dungeonGate("Sứ Giả Dịch Chuyển Thâm Uyên", "Liệt Diễm Thâm Uyên", 90, "Truyền Thuyết Thâm Uyên"),
	992:  dungeonGate("Sứ Giả Dịch Chuyển Lang Huyệt", "Trở Về Lang Huyệt", 100, "Răng Sói Bạch Kim"),
	1759: dungeonGate("Thợ Săn Muỗi", "Quỷ Hút Máu", 120, "Thư Cầu Cứu Kỳ Quái"),
	61: {"Trưởng Cận Vệ Mật Đạo", "Mật Đạo mở lúc {open} {days}, từ cấp 30. Ngươi muốn vào chứ?",
		[][2]string{{"Vào Mật Đạo", "passage_enter"}, {"Hướng dẫn", "passage_guide"}}, eventplan.SecretPassage},
	1119: {"Sứ Giả Dịch Chuyển Tầng 3 Mật Đạo", "Quái ở tầng 3 cấp 80, ngươi muốn lên chứ?",
		[][2]string{{"Lên tầng 3", "passage_climb"}}, ""},
	47: {"Sứ Giả Đoạt Bảo Kỳ Binh", "Đấu trường mở lúc {open} {days}, cửa đóng lúc {+15}, từ cấp 40. Ngươi muốn vào chứ?",
		[][2]string{{"Vào đấu trường", "treasure_enter"}, {"Tìm hiểu quy tắc", "treasure_guide"}}, eventplan.TreasureArena},
	2144: {"Kỳ Thạch Bảo Bảo", "Đừng để trái bóng đó đụng vào ta~", [][2]string{{"Rời khỏi", "plaza_leave"}}, ""},
}

func dungeonGate(who, where string, level int, entry string) eventMenu {
	text := fmt.Sprintf("%s cần cấp %d và [%s], mỗi người trong nhóm đều phải có. Nhận tại Sử Giả Mở Phụ Bản ở Tiên Lạp Thành.", where, level, entry)
	return eventMenu{who, text, [][2]string{{"Vào phụ bản", "dungeon_enter"}, {"Hướng dẫn phụ bản", "dungeon_guide"}}, ""}
}

func (h *Handler) SetTeamEvents(events TeamEvents) {
	h.teamEvents = events
}

func (h *Handler) showEventMenu(ctx *rtmp.RPCContext, npcID int, menu eventMenu) error {
	options := make([]map[string]interface{}, len(menu.options))
	for i, option := range menu.options {
		options[i] = map[string]interface{}{"label": option[0], "func": teamEventPrefix + option[1]}
	}
	return ctx.Connection.SendCallbackSync("onList", npcID, menu.name, eventplan.Fill(menu.event, menu.text), options)
}

func (h *Handler) chooseEvent(ctx *rtmp.RPCContext, choice string) error {
	if letter, isAnswer := strings.CutPrefix(choice, dungeonAnswer); isAnswer {
		return h.teamEvents.AnswerInDungeon(ctx, letter)
	}
	actions := map[string]func(*rtmp.RPCContext) error{
		"triple_award": h.teamEvents.TakeTripleAward,
		"triple_leave": h.teamEvents.LeaveTripleTown,
		"plaza_enter":  h.teamEvents.EnterGemPlaza,
		"plaza_award":  h.teamEvents.TakeGemPlazaAward,
		"plaza_leave":  h.teamEvents.LeaveGemPlaza,
		"tula_leave":   h.teamEvents.LeaveTula,
		"mirage_room1": h.mirageRoom(1),
		"mirage_room2": h.mirageRoom(2),
		"mirage_room3": h.mirageRoom(3),
		"mirage_guide": func(ctx *rtmp.RPCContext) error {
			return ctx.Connection.SendCallback("onNpcMsg", mirageNPC, eventplan.Fill(eventplan.Mirage, mirageGuide))
		},
		"mirage_start":   h.teamEvents.StartMirageRace,
		"mirage_award":   h.teamEvents.TakeMirageAward,
		"mirage_leave":   h.teamEvents.LeaveMirage,
		"hall_leave":     h.teamEvents.LeaveDemonHall,
		"arena_sign":     h.teamEvents.SignUpArenaAtGuard,
		"arena_enter":    h.teamEvents.EnterArenaAtGuard,
		"arena_leave":    h.teamEvents.LeaveArena,
		"dungeon_enter":  h.teamEvents.EnterDungeon,
		"dungeon_guide":  h.teamEvents.ShowDungeonGuide,
		"passage_enter":  h.teamEvents.EnterPassage,
		"passage_climb":  h.teamEvents.ClimbPassage,
		"passage_guide":  h.teamEvents.ShowPassageGuide,
		"treasure_enter": h.teamEvents.EnterTreasureArena,
		"treasure_guide": h.teamEvents.ShowTreasureArenaGuide,
	}
	if action, ok := actions[choice]; ok {
		return action(ctx)
	}
	return nil
}

func (h *Handler) mirageRoom(room int) func(*rtmp.RPCContext) error {
	return func(ctx *rtmp.RPCContext) error { return h.teamEvents.EnterMirage(ctx, room) }
}
