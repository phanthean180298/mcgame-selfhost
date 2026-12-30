// Open-sourced by BaoLT

// "Ảo Cảnh Tầm Bảo" (activity 38): the menus of its messengers, the gate of each floor, the monsters and the
// chests. Monsters, chests and gate have ids of their own range, so a click or a gate use is told apart
// from the fixed ones of the map. The client sends "hitNpc" by itself when a monster, which roams up to
// 300 px each way, touches the player, so a refusal there stays silent.
package activity

import (
	"context"
	"errors"
	"math/rand/v2"
	"strconv"

	"mcgame-server/internal/application/mirage"
	"mcgame-server/internal/application/teamevent"
	"mcgame-server/internal/application/trials"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/gamedata/predef"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	mirageSquad = 3
	mirageRoam  = 425
)

var (
	errMirageFar  = errors.New("too far away")
	errMirageKey  = errors.New("key missing")
	errMirageDead = errors.New("no health left")

	mirageCreatures = map[int][]int{
		mirage.Imp:   {1780, 1781, 1782, 1783},
		mirage.Guard: {1784, 1785, 1786, 1787, 1788},
		mirage.Elite: {1789, 1790, 1791, 1792, 1793},
	}
	mirageMessages = map[error]string{
		mirage.ErrClosed:      "Ảo Cảnh Tầm Bảo mở lúc {open} {days}",
		mirage.ErrLevel:       "Cần đạt Lv50 trở lên",
		mirage.ErrNotIn:       "Bạn chưa tham gia sự kiện",
		mirage.ErrNotYet:      "Sự kiện diễn ra từ {+30} đến {close}",
		mirage.ErrGone:        "Mục tiêu này không còn nữa",
		mirage.ErrBusy:        "Mục tiêu này đang có người khác",
		errMirageFar:          "Mục tiêu quá xa",
		errMirageKey:          "Không có chìa khóa phù hợp",
		errMirageDead:         "Hãy hồi phục HP trước khi chiến đấu",
		pkgerrors.ErrInBattle: "Không thể thao tác khi đang chiến đấu",
	}
)

func (h *Handler) StartMirage(ctx context.Context, event *mirage.Event, awards *teamevent.Awards) {
	h.mirage, h.mirageAwards = event, awards
	go event.Run(ctx, mirageStage{h})
}

func (h *Handler) refuseMirage(ctx *rtmp.RPCContext, characterID int64, err error) error {
	message := "Thao tác chưa thành công, hãy thử lại"
	for known, text := range mirageMessages {
		if errors.Is(err, known) {
			message = eventplan.Fill(eventplan.Mirage, text)
		}
	}
	h.logger.Warn("mirage request refused", zap.String("method", ctx.Method), zap.Int64("character_id", characterID), zap.Error(err))
	return ctx.Connection.SendCallback("onSystemSay", message)
}

func (h *Handler) mirageMenu(ctx *rtmp.RPCContext, pick func(*domainchar.Character) (int, error)) error {
	character, err := h.gamePlayer(ctx, "mirageMenu")
	if err != nil {
		return err
	}
	if ctx.Connection.IsInBattle() {
		return h.refuseMirage(ctx, character.ID, pkgerrors.ErrInBattle)
	}
	mapID, err := pick(character)
	if err != nil {
		return h.refuseMirage(ctx, character.ID, err)
	}
	return h.goToEvent(ctx, character.ID, mapID)
}

func (h *Handler) EnterMirage(ctx *rtmp.RPCContext, room int) error {
	id, _ := strconv.ParseInt(ctx.CharacterID, 10, 64)
	team := h.followersOf(ctx, id)
	hasEntered := false
	err := h.mirageMenu(ctx, func(character *domainchar.Character) (int, error) {
		mapID, err := h.mirage.Room(room, character.Level)
		hasEntered = err == nil
		return mapID, err
	})
	if err != nil || !hasEntered {
		return err
	}
	h.bring(ctx, team, func(caller *rtmp.RPCContext, member *domainchar.Character) error {
		mapID, err := h.mirage.Room(room, member.Level)
		if err != nil {
			return err
		}
		return h.goToEvent(caller, member.ID, mapID)
	}, func(caller *rtmp.RPCContext, err error) {
		_ = h.refuseMirage(caller, caller.Connection.GetCharacterID(), err)
	})
	return nil
}

func (h *Handler) StartMirageRace(ctx *rtmp.RPCContext) error {
	return h.mirageMenu(ctx, func(character *domainchar.Character) (int, error) {
		if mapID, _ := ctx.Connection.GetSceneInfo(); !mirage.IsRoom(mapID) {
			return 0, mirage.ErrNotIn
		}
		return h.mirage.Start(teamevent.Player{ID: character.ID, Name: character.Name}, character.Level)
	})
}

func (h *Handler) TakeMirageAward(ctx *rtmp.RPCContext) error {
	return h.teamAwardMenu(ctx, h.mirageAwards)
}

func (h *Handler) LeaveMirage(ctx *rtmp.RPCContext) error {
	mapID, _ := ctx.Connection.GetSceneInfo()
	if mirage.IsRoom(mapID) || mirage.FloorOf(mapID) > 0 {
		return h.leaveEventMap(ctx, mapID)
	}
	return nil
}

func (h *Handler) takeMirageGate(ctx *rtmp.RPCContext, characterID int64, mapID, gateID int) error {
	id, x, y, ok := h.mirage.Gate(characterID)
	if !ok || id != gateID || mirage.FloorOf(mapID) == 0 || !h.mazeTravel.NearPoint(ctx, characterID, x, y) {
		return pkgerrors.ErrInvalidTeleport
	}
	next, arrival, err := h.mirage.Climb(characterID, gateID)
	if err != nil {
		return h.refuseMirage(ctx, characterID, err)
	}
	h.tally.Count(characterID, "best.mirage", 0, int64(mirage.FloorOf(next)))
	if arrival != nil {
		if arrival.Place == 1 {
			h.tally.Count(characterID, "mirage_first", 0, 1)
		}
		h.saveTeamAward(h.mirageAwards, characterID, arrival.Day, arrival.Place, int(arrival.Time.Unix()))
	}
	return h.goToEvent(ctx, characterID, next)
}

func (h *Handler) ClickMirage(ctx *rtmp.RPCContext, characterID int64, id int) (bool, error) {
	if h.mirage == nil || !mirage.IsThing(id) {
		return false, nil
	}
	character, err := h.gamePlayer(ctx, "ClickMirage")
	if err != nil {
		return true, err
	}
	if err := h.useMirageThing(ctx, character, id); err != nil {
		return true, h.refuseMirage(ctx, characterID, err)
	}
	return true, nil
}

func (h *Handler) HitMirage(ctx *rtmp.RPCContext, id int) (bool, error) {
	if h.mirage == nil || !mirage.IsThing(id) {
		return false, nil
	}
	character, err := h.gamePlayer(ctx, "HitMirage")
	if err != nil {
		return true, err
	}
	if err := h.useMirageThing(ctx, character, id); err != nil {
		h.logger.Debug("mirage monster did not start a fight", zap.Int64("character_id", character.ID), zap.Error(err))
	}
	return true, nil
}

func (h *Handler) useMirageThing(ctx *rtmp.RPCContext, character *domainchar.Character, id int) error {
	if ctx.Connection.IsInBattle() {
		return pkgerrors.ErrInBattle
	}
	thing, err := h.mirage.Claim(character.ID, id)
	if err != nil {
		return err
	}
	roam := mirageRoam
	if thing.Chest() {
		roam = 0
	}
	if !h.mazeTravel.NearWanderer(ctx, character.ID, thing.X, thing.Y, roam) {
		err = errMirageFar
	} else if thing.Chest() {
		err = h.openMirageChest(ctx, character, thing)
	} else {
		err = h.fightMirage(ctx, character, thing)
	}
	if err != nil {
		h.mirage.Settle(id, false)
	}
	return err
}

func (h *Handler) openMirageChest(ctx *rtmp.RPCContext, character *domainchar.Character, thing mirage.Thing) error {
	free, err := h.itemService.GetBagRemainingSlots(ctx.Context, character.ID)
	if err != nil {
		return err
	}
	if free < 1 {
		return pkgerrors.ErrInventoryFull
	}
	lock := mirage.Locks[thing.NPC]
	if lock.Key != 0 {
		spent, err := h.itemService.ConsumeCarriedItemsByTemplateID(ctx.Context, character.ID, lock.Key, 1)
		if errors.Is(err, pkgerrors.ErrInsufficientFunds) {
			return errMirageKey
		}
		if err != nil {
			return err
		}
		h.sendSpentItems(ctx, spent)
	}
	h.removeMirageThing(thing.ID)
	h.tally.Count(character.ID, "chest", int64(thing.NPC), 1)
	h.giveMiragePlan(ctx, character.ID, lock.Plan)
	return nil
}

func (h *Handler) giveMiragePlan(ctx *rtmp.RPCContext, characterID int64, plan string) {
	itemID, count := mirage.Pick(h.gameData.PlansOf(plan), rand.Float64())
	if itemID == 0 {
		h.logger.Error("mirage plan is empty", zap.String("plan", plan))
		return
	}
	h.giveGameItem(ctx, characterID, itemID, count)
}

func (h *Handler) removeMirageThing(id int) {
	viewers, mapID := h.mirage.Settle(id, true)
	h.tellOnMap(viewers, mapID, "onNpcOff", id)
}

func mirageFloor(kind, level int) trials.Floor {
	choices, squad := mirageCreatures[kind], make([]int, mirageSquad)
	for i := range squad {
		squad[i] = choices[rand.IntN(len(choices))]
	}
	return trials.Floor{Level: level, Creatures: squad}
}

func (h *Handler) fightMirage(ctx *rtmp.RPCContext, character *domainchar.Character, thing mirage.Thing) error {
	if character.CurrentHP <= 0 {
		return errMirageDead
	}
	connection := ctx.Connection
	battle, err := h.combatService.StartPVEBattleWithMultipleEnemies(context.Background(), character.ID, 0, connection.GetChannelID(), h.trialEnemies(mirageFloor(thing.NPC, character.Level)), connection.IsPlayerInFront())
	if err != nil {
		return err
	}
	battle.OnEnded = func(winner combatdomain.Side) {
		if winner != combatdomain.SidePlayer {
			h.mirage.Settle(thing.ID, false)
			return
		}
		h.removeMirageThing(thing.ID)
		h.payMirageFight(&rtmp.RPCContext{Context: context.Background(), Connection: connection, CharacterID: ctx.CharacterID}, character.ID, thing.NPC)
	}
	h.openMenuBattle(ctx, character.ID, battle)
	return nil
}

func (h *Handler) payMirageFight(ctx *rtmp.RPCContext, characterID int64, kind int) {
	reward := mirage.RewardOf(kind)
	rate := reward.Exp
	if h.mirage.Doubled(characterID) {
		rate *= 2
	}
	h.giveMazeExp(ctx, characterID, rate)
	character, err := h.characterRepo.FindByID(ctx.Context, characterID)
	if err != nil {
		h.logger.Error("mirage money not given", zap.Int64("character_id", characterID), zap.Error(err))
		return
	}
	level := min(max(character.Level, 0), len(predef.BasicGetMoney)-1)
	character.MoneyBind += int64(float64(predef.BasicGetMoney[level]) * reward.Money)
	if err := h.characterRepo.Update(ctx.Context, character); err != nil {
		h.logger.Error("mirage money not saved", zap.Int64("character_id", characterID), zap.Error(err))
		return
	}
	_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"moneyBind": character.MoneyBind})
	for _, plan := range reward.Plans(rand.Float64) {
		h.giveMiragePlan(ctx, characterID, plan)
	}
}
