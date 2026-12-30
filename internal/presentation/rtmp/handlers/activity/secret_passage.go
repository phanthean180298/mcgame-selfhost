// "Mật Đạo Phản Kích Chiến": every evening the guard NPC 61 lets players into the passage, where quest 1850 of NPC 277
// asks for four hundred of its monsters. At other hours one gets in with a book, alone, for as long as the book says
// (one hour for 128, called the one of 1 hour in gift bag 5887, and four for 2137). The buff of the book shows the time.
// Whoever is inside when neither the event nor a book holds is brought back to the guard, after the fight if there is one.
// The words of the menus are ours: the data has none for NPC 61 and NPC 1119.
package activity

import (
	"context"
	"errors"
	"slices"
	"strconv"
	"time"

	appbuff "mcgame-server/internal/application/buff"
	domainbuff "mcgame-server/internal/domain/buff"
	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	passageBuff      = 2473
	passageLevel     = 30
	passageGuard     = 61
	passageUsher     = 1119
	passageGuardMap  = 15
	passageGuardX    = 1763
	passageGuardY    = 637
	passageFirst     = 140106
	passageSecond    = 140105
	passageThird     = 140104
	passageCheckTime = 20 * time.Second
	passageGuide     = "1. Mật Đạo mở lúc {open} đến {close} {days}, từ cấp 30\n" +
		"2. Nhận nhiệm vụ Mật Đạo Phản Kích Chiến ở Trưởng Cận Vệ Đông Huyền tại Đông Huyền Thành\n" +
		"3. Tầng 1 và tầng 2 nhận gấp 2 kinh nghiệm quái, tầng 3 nhận gấp 2,5 và có quái cấp 80\n" +
		"4. Ngoài giờ có thể dùng Sách Dịch Chuyển Mật Đạo, không dùng được khi đang ở trong nhóm"
)

var (
	errPassageClosed = errors.New("passage closed")
	errPassageLevel  = errors.New("level too low for the passage")
	errPassageGroup  = errors.New("the book works alone only")

	passageFloors   = []int{passageFirst, passageSecond, passageThird}
	passageBooks    = map[int]time.Duration{128: time.Hour, 2137: 4 * time.Hour}
	passageMessages = map[error]string{
		errPassageClosed:      "Mật Đạo mở lúc {open} {days}. Trước giờ đó hãy dùng Sách Dịch Chuyển Mật Đạo",
		errPassageLevel:       "Cần đạt cấp 30 trở lên",
		errPassageGroup:       "Không thể sử dụng khi đang ở trong nhóm",
		errMirageFar:          "Mục tiêu quá xa",
		pkgerrors.ErrInBattle: "Không thể thao tác khi đang chiến đấu",
	}
)

func isPassageBook(itemID int) bool { return passageBooks[itemID] > 0 }

func (h *Handler) refusePassage(ctx *rtmp.RPCContext, err error) error {
	for known, text := range passageMessages {
		if errors.Is(err, known) {
			return ctx.Connection.SendCallback("onSystemSay", eventplan.Fill(eventplan.SecretPassage, text))
		}
	}
	h.logger.Error("passage not entered", zap.String("character_id", ctx.CharacterID), zap.Error(err))
	return ctx.Connection.SendCallback("onSystemSay", "Thao tác chưa thành công, hãy thử lại")
}

func (h *Handler) ShowPassageGuide(ctx *rtmp.RPCContext) error {
	return ctx.Connection.SendCallback("a", eventplan.Fill(eventplan.SecretPassage, passageGuide))
}

func (h *Handler) EnterPassage(ctx *rtmp.RPCContext) error {
	return h.goIntoPassage(ctx, passageGuard, passageFirst)
}

func (h *Handler) ClimbPassage(ctx *rtmp.RPCContext) error {
	return h.goIntoPassage(ctx, passageUsher, passageThird)
}

func (h *Handler) goIntoPassage(ctx *rtmp.RPCContext, npcID, floor int) error {
	character, err := h.gamePlayer(ctx, "goIntoPassage")
	if err != nil {
		return err
	}
	npc := h.gameData.GetNPC(npcID)
	mapID, _ := ctx.Connection.GetSceneInfo()
	switch {
	case npc == nil:
		err = pkgerrors.ErrNotFound
	case ctx.Connection.IsInBattle():
		err = pkgerrors.ErrInBattle
	case int(npc.PosMapID) != mapID || !h.mazeTravel.NearPoint(ctx, character.ID, int(npc.PosX), int(npc.PosY)):
		err = errMirageFar
	case character.Level < passageLevel:
		err = errPassageLevel
	case !h.mayStayInPassage(ctx.Context, character.ID, time.Now()):
		err = errPassageClosed
	default:
		err = h.leadIntoPassage(ctx, character.ID, floor)
	}
	if err != nil {
		return h.refusePassage(ctx, err)
	}
	return nil
}

func (h *Handler) leadIntoPassage(ctx *rtmp.RPCContext, characterID int64, floor int) error {
	team := h.followersOf(ctx, characterID)
	if err := h.goToEvent(ctx, characterID, floor); err != nil {
		return err
	}
	h.bring(ctx, team, func(caller *rtmp.RPCContext, member *domainchar.Character) error {
		switch {
		case member.Level < passageLevel:
			return errPassageLevel
		case !h.mayStayInPassage(ctx.Context, member.ID, time.Now()):
			return errPassageClosed
		}
		return h.goToEvent(caller, member.ID, floor)
	}, func(caller *rtmp.RPCContext, err error) { _ = h.refusePassage(caller, err) })
	return nil
}

func (h *Handler) mayStayInPassage(ctx context.Context, characterID int64, now time.Time) bool {
	if eventplan.Running(eventplan.SecretPassage, now) {
		return true
	}
	if h.buffService == nil {
		return false
	}
	active, err := h.buffService.ListActive(ctx, characterID)
	if err != nil {
		h.logger.Error("book of the passage not read, the player stays", zap.Int64("character_id", characterID), zap.Error(err))
		return true
	}
	return slices.ContainsFunc(active, func(b *domainbuff.Buff) bool { return b.BuffID == passageBuff })
}

func (h *Handler) usePassageBook(caller *rtmp.RPCContext, characterID int64, itemID int) error {
	if err := h.readPassageBook(caller, characterID, passageBooks[itemID]); err != nil {
		_ = h.refusePassage(caller, err)
		return pkgerrors.ErrCannotUseItem
	}
	return nil
}

func (h *Handler) readPassageBook(caller *rtmp.RPCContext, characterID int64, lasts time.Duration) error {
	if h.buffService == nil || h.mazeTravel == nil {
		return pkgerrors.ErrSystemError
	}
	if caller.Connection.IsInBattle() {
		return pkgerrors.ErrInBattle
	}
	character, err := h.characterRepo.FindByID(caller.Context, characterID)
	if err != nil {
		return err
	}
	if _, team, err := h.eventTeam(caller.Context, character); err != nil || len(team) > 0 {
		return errors.Join(err, errPassageGroup)
	}
	buff, err := h.buffService.AddOrRefresh(caller.Context, characterID, appbuff.AddRequest{
		BuffID: passageBuff, BuffType: domainbuff.TypeTimed, Source: "passage_book", Duration: lasts, Extend: true,
	})
	if err != nil {
		return err
	}
	_ = caller.Connection.SendCallback("upLongBuff", h.buffService.BuildLongBuffPayload(buff))
	if mapID, _ := caller.Connection.GetSceneInfo(); slices.Contains(passageFloors, mapID) {
		return nil
	}
	if err := h.goToEvent(caller, characterID, passageFirst); err != nil {
		h.logger.Error("book of the passage read, player not moved", zap.Int64("character_id", characterID), zap.Error(err))
	}
	return nil
}

func (h *Handler) showPassage(connection *rtmp.Connection, characterID int64, mapID int) {
	if connection == nil || !slices.Contains(passageFloors, mapID) {
		return
	}
	h.passageGuests.Store(characterID, struct{}{})
	h.checkPassageGuest(characterID, time.Now())
}

func (h *Handler) checkPassageGuest(characterID int64, now time.Time) {
	caller := h.callerOf(characterID)
	if caller == nil {
		h.passageGuests.Delete(characterID)
		return
	}
	if mapID, _ := caller.Connection.GetSceneInfo(); !slices.Contains(passageFloors, mapID) {
		h.passageGuests.Delete(characterID)
		return
	}
	if caller.Connection.IsInBattle() || h.mayStayInPassage(caller.Context, characterID, now) {
		return
	}
	_ = caller.Connection.SendCallback("onSystemSay", "Mật Đạo đã đóng")
	if err := h.mazeTravel.MoveCharacter(caller, characterID, passageGuardMap, passageGuardX, passageGuardY); err != nil {
		h.logger.Warn("player left in the closed passage", zap.String("character_id", strconv.FormatInt(characterID, 10)), zap.Error(err))
		return
	}
	h.passageGuests.Delete(characterID)
}

func (h *Handler) StartPassage(ctx context.Context) {
	go func() {
		ticker := time.NewTicker(passageCheckTime)
		defer ticker.Stop()
		wasOpen := eventplan.Running(eventplan.SecretPassage, time.Now())
		for {
			select {
			case <-ctx.Done():
				return
			case now := <-ticker.C:
				isOpen := eventplan.Running(eventplan.SecretPassage, now)
				if isOpen && !wasOpen {
					h.rtmpServer.BroadcastToAll("onSystemMidMsg", "Mật Đạo Phản Kích Chiến bắt đầu, hãy gặp Trưởng Cận Vệ Mật Đạo ở Lê Dương Bắc")
				}
				wasOpen = isOpen
				h.passageGuests.Range(func(id, _ any) bool {
					h.checkPassageGuest(id.(int64), now)
					return true
				})
			}
		}
	}()
}
