// Open-sourced by BaoLT

// What the players see of a hall: the menu, the booking list, the way in and out, and the rings.
package wedding

import (
	"context"
	"fmt"
	"strconv"
	"strings"
	"time"

	appwedding "mcgame-server/internal/application/wedding"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (h *Handler) ShowWeddingMenu(ctx *rtmp.RPCContext, npcID int) error {
	options := []map[string]interface{}{{"label": "Đặt trước lễ đường", "func": "wedding_list"}}
	for _, tier := range appwedding.Tiers {
		options = append(options, map[string]interface{}{
			"label": fmt.Sprintf("%s (%d vạn bạc)", tier.Name, tier.Silver/10_000),
			"func":  fmt.Sprintf("wedding_hold_%d", tier.Venue),
		})
	}
	options = append(options, map[string]interface{}{"label": "Nhiệm vụ liên quan", "func": fmt.Sprintf("related_quests_%d", npcID)})
	return ctx.Connection.SendCallbackSync("onList", npcID, "Quản Lý Lễ Đường",
		"Các ngươi đúng là trời sinh 1 cặp, hôm nay được ở bên nhau, ngày sau phải biết trân trọng, chúc các ngươi hạnh phúc", options)
}

func (h *Handler) ChooseWedding(ctx *rtmp.RPCContext, choice string) error {
	characterID, err := h.player(ctx)
	if err != nil {
		return err
	}
	if choice == "list" {
		return h.showList(ctx)
	}
	venue, err := strconv.Atoi(strings.TrimPrefix(choice, "hold_"))
	if err != nil {
		return pkgerrors.ErrInvalidArgs
	}
	return h.hold(ctx, characterID, venue)
}

func (h *Handler) showList(ctx *rtmp.RPCContext) error {
	halls, err := h.service.Halls(ctx.Context)
	if err != nil {
		return err
	}
	rows := make([]interface{}, 0, len(halls))
	for _, hall := range halls {
		rows = append(rows, map[string]interface{}{
			"cid": hall.CID, "cname": hall.CName, "pid": hall.PID, "pname": hall.PName,
			"line": hall.Line, "date": hall.Date, "flag": hall.Flag,
		})
	}
	return ctx.Connection.SendCallback("onInitBookList", rows)
}

func (h *Handler) Book(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.player(ctx)
	if err != nil {
		return nil, err
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	form, ok := args[0].(map[string]interface{})
	if !ok {
		return nil, pkgerrors.ErrInvalidArgs
	}
	line, hour, minute, flag := whole(form["line"]), whole(form["hour"]), whole(form["minute"]), whole(form["flag"])
	hall, err := h.service.Book(ctx.Context, characterID, line, hour, minute, flag)
	if err != nil {
		return nil, h.refuse(ctx, characterID, err)
	}
	wait := time.Until(time.UnixMilli(hall.Date)).Round(time.Minute)
	h.server.BroadcastToAll("onSysEvent", map[string]interface{}{
		"t": eventBooked, "c": hall.CID, "n": hall.CName, "l": hall.Line,
		"h": int(wait.Hours()), "m": int(wait.Minutes()) % 60,
	})
	return nil, h.showList(ctx)
}

func (h *Handler) Cancel(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.player(ctx)
	if err != nil {
		return nil, err
	}
	if err := h.service.Cancel(ctx.Context, characterID); err != nil {
		return nil, h.refuse(ctx, characterID, err)
	}
	return nil, h.showList(ctx)
}

func (h *Handler) hold(ctx *rtmp.RPCContext, characterID int64, venue int) error {
	line := ctx.Connection.GetChannelID()
	partnerHere := false
	if halls, err := h.service.Halls(ctx.Context); err == nil {
		for _, hall := range halls {
			if hall.Has(characterID) {
				partnerHere = h.connectionOnLine(hall.Partner(characterID), line) != nil
			}
		}
	}
	hall, silver, err := h.service.Hold(ctx.Context, characterID, line, venue, partnerHere)
	if err != nil {
		return h.refuse(ctx, characterID, err)
	}
	h.tally.Count(hall.CID, "wedding", int64(venue), 1)
	h.tally.Count(hall.PID, "wedding", int64(venue), 1)
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"money": silver})
	h.server.BroadcastToAll("onSysEvent", map[string]interface{}{
		"t": eventStart, "c1": hall.CID, "n1": hall.CName, "c2": hall.PID, "n2": hall.PName,
	})
	if partner := h.connectionOnLine(hall.Partner(characterID), line); partner != nil {
		_ = partner.SendCallback("onSystemSay", "Hôn lễ của bạn đã bắt đầu, hãy tới Quản Lý Lễ Đường ở Quyến Cố Thành và chọn Đặt trước lễ đường, Vào lễ đường")
	}
	return h.goIn(ctx, characterID, hall)
}

func (h *Handler) Enter(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.player(ctx)
	if err != nil {
		return nil, err
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	invited := func(templateID int) (bool, error) {
		count, err := h.bag.CountCarriedItemsByTemplateID(ctx.Context, characterID, templateID)
		return count > 0, err
	}
	hall, err := h.service.Enter(ctx.Context, int64(whole(args[0])), characterID, ctx.Connection.GetChannelID(), invited)
	if err != nil {
		return nil, h.refuse(ctx, characterID, err)
	}
	return nil, h.goIn(ctx, characterID, hall)
}

func (h *Handler) goIn(ctx *rtmp.RPCContext, characterID int64, hall appwedding.Hall) error {
	tier, _ := appwedding.TierOf(hall.Venue)
	x, y := h.travel.SafePoint(tier.MapID)
	if err := h.travel.MoveCharacter(ctx, characterID, tier.MapID, x, y); err != nil {
		return err
	}
	if !hall.Has(characterID) {
		h.tally.Count(hall.CID, "wedding_guest", characterID, 1)
		h.tally.Count(hall.PID, "wedding_guest", characterID, 1)
		return nil
	}
	partner := h.connectionOnLine(hall.Partner(characterID), hall.Line)
	if partner == nil {
		return nil
	}
	if room, _ := partner.GetSceneInfo(); room != tier.MapID {
		return nil
	}
	return h.askRings(ctx, characterID, partner)
}

func (h *Handler) askRings(ctx *rtmp.RPCContext, characterID int64, partner *rtmp.Connection) error {
	hall, first, err := h.service.AskRings(ctx.Context, characterID)
	if err != nil || !first {
		return err
	}
	groom, bride, err := h.couple(ctx.Context, hall)
	if err != nil {
		return err
	}
	groomConn, brideConn := ctx.Connection, partner
	if groom.id != characterID {
		groomConn, brideConn = partner, ctx.Connection
	}
	if err := groomConn.SendCallback("onChangeRingMale", bride.name); err != nil {
		return err
	}
	return brideConn.SendCallback("onChangeRingFemale", groom.name)
}

func (h *Handler) ChangeRing(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	characterID, err := h.player(ctx)
	if err != nil {
		return nil, err
	}
	hall, both, err := h.service.AcceptRing(ctx.Context, characterID)
	if err != nil {
		return nil, h.refuse(ctx, characterID, err)
	}
	if !both {
		return nil, nil
	}
	groom, bride, err := h.couple(ctx.Context, hall)
	if err != nil {
		return nil, err
	}
	h.server.BroadcastToAll("onSysEvent", map[string]interface{}{
		"t": eventRings, "c1": bride.id, "n1": bride.name, "c2": groom.id, "n2": groom.name,
	})
	return nil, nil
}

type spouse struct {
	id   int64
	name string
}

func (h *Handler) couple(ctx context.Context, hall appwedding.Hall) (groom, bride spouse, err error) {
	booker, err := h.characters.FindByID(ctx, hall.CID)
	if err != nil {
		return spouse{}, spouse{}, err
	}
	first, second := spouse{hall.CID, hall.CName}, spouse{hall.PID, hall.PName}
	if booker.Gender == genderFemale {
		return second, first, nil
	}
	return first, second, nil
}

func (h *Handler) emptyClosedHalls(ctx context.Context) {
	halls, err := h.service.Halls(ctx)
	if err != nil {
		h.logger.Error("wedding halls not read", zap.Error(err))
		return
	}
	open := map[[2]int]bool{}
	for _, hall := range halls {
		if tier, held := appwedding.TierOf(hall.Venue); held {
			open[[2]int{hall.Line, tier.MapID}] = true
		}
	}
	x, y := h.travel.SafePoint(homeMap)
	for _, id := range h.server.GetOnlineCharacterIDs() {
		conn := h.server.GetConnectionByCharacterID(id)
		if conn == nil || conn.IsInBattle() {
			continue
		}
		room, characterID := conn.GetSceneInfo()
		if !isHall(room) || open[[2]int{conn.GetChannelID(), room}] {
			continue
		}
		call := &rtmp.RPCContext{Context: ctx, ConnID: conn.ID, CharacterID: id, Connection: conn}
		if err := h.travel.MoveCharacter(call, characterID, homeMap, x, y); err != nil {
			h.logger.Error("wedding guest not sent home", zap.Int64("character_id", characterID), zap.Error(err))
		}
	}
}

func isHall(mapID int) bool {
	for _, tier := range appwedding.Tiers {
		if tier.MapID == mapID {
			return true
		}
	}
	return false
}

func whole(value interface{}) int {
	number, ok := value.(float64)
	if !ok {
		return -1
	}
	return int(number)
}
