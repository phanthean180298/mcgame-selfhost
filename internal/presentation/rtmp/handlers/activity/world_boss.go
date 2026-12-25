// "Boss Thế Giới": entering and leaving the map of Hydra, fights against the one shared life, cheering and paying to
// fight again at once. What a fight takes off the boss is read when the battle is over.
package activity

import (
	"context"
	"errors"

	"mcgame-server/internal/application/trials"
	"mcgame-server/internal/application/worldboss"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/eventplan"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	cheerByGold   = 1
	cheerBySilver = 2
)

var errBossMoney = errors.New("not enough money for the world boss")

var bossMessages = map[error]string{
	worldboss.ErrClosed:   "Boss Thế Giới chưa mở. Boss xuất hiện {days}, {open}-{close}",
	worldboss.ErrLevel:    "Cần đạt cấp 50 trở lên",
	worldboss.ErrOutside:  "Bạn chưa vào khu vực Boss Thế Giới",
	worldboss.ErrResting:  "Hãy chờ hết thời gian nghỉ rồi chiến đấu tiếp",
	worldboss.ErrFighting: "Không thể thao tác khi đang chiến đấu",
	worldboss.ErrMaxCheer: "Đã là cấp cao nhất",
	errBossMoney:          "Không đủ tiền",
	pkgerrors.ErrInBattle: "Không thể thao tác khi đang chiến đấu",
}

func (h *Handler) registerWorldBoss(dispatcher *rtmp.RPCDispatcher) {
	dispatcher.Register("canEnterWbMap", h.EnterWorldBoss)
	dispatcher.Register("wbLeaveMap", h.LeaveWorldBoss)
	dispatcher.Register("wbBattleCheck", h.FightWorldBoss)
	dispatcher.Register("wbReliveNow", h.RelieveWorldBoss)
	dispatcher.Register("wbStrongBattle", h.CheerWorldBoss)
	dispatcher.Register("wbAutoBattle", h.AutoWorldBoss)
	dispatcher.Register("takeWbAward", h.TakeWorldBossAward)
}

func (h *Handler) bossPlayer(ctx *rtmp.RPCContext, method string) (*domainchar.Character, error) {
	character, err := h.gamePlayer(ctx, method)
	if err != nil {
		return nil, err
	}
	if h.worldBoss == nil {
		return nil, pkgerrors.ErrSystemError
	}
	return character, nil
}

func (h *Handler) refuseBoss(ctx *rtmp.RPCContext, characterID int64, err error) (interface{}, error) {
	for known, text := range bossMessages {
		if errors.Is(err, known) {
			return nil, ctx.Connection.SendCallback("onSystemSay", eventplan.Fill(eventplan.WorldBoss, text))
		}
	}
	h.logger.Error("world boss call failed", zap.Int64("character_id", characterID), zap.Error(err))
	return nil, ctx.Connection.SendCallback("onSystemSay", "Thao tác chưa thành công, hãy thử lại")
}

func (h *Handler) EnterWorldBoss(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	character, err := h.bossPlayer(ctx, "canEnterWbMap")
	if err != nil {
		return nil, err
	}
	if ctx.Connection.IsInBattle() {
		return h.refuseBoss(ctx, character.ID, pkgerrors.ErrInBattle)
	}
	if err := h.worldBoss.Enter(character.ID, character.Name, character.ClassID, character.Level); err != nil {
		return h.refuseBoss(ctx, character.ID, err)
	}
	if err := h.goToEvent(ctx, character.ID, worldboss.MapID); err != nil {
		h.worldBoss.Leave(character.ID)
		return h.refuseBoss(ctx, character.ID, err)
	}
	return nil, nil
}

func (h *Handler) LeaveWorldBoss(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	character, err := h.bossPlayer(ctx, "wbLeaveMap")
	if err != nil {
		return nil, err
	}
	if ctx.Connection.IsInBattle() {
		return h.refuseBoss(ctx, character.ID, pkgerrors.ErrInBattle)
	}
	h.worldBoss.Leave(character.ID)
	_ = ctx.Connection.SendCallback("onClearWbView", !h.worldBoss.Open())
	return nil, h.leaveEventMap(ctx, worldboss.MapID)
}

func (h *Handler) FightWorldBoss(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	character, err := h.bossPlayer(ctx, "wbBattleCheck")
	if err != nil {
		return nil, err
	}
	if err := h.startBossFight(ctx, character); err != nil {
		return h.refuseBoss(ctx, character.ID, err)
	}
	return nil, nil
}

func (h *Handler) startBossFight(ctx *rtmp.RPCContext, character *domainchar.Character) error {
	if ctx.Connection.IsInBattle() {
		return pkgerrors.ErrInBattle
	}
	if current, _ := ctx.Connection.GetSceneInfo(); current != worldboss.MapID {
		return worldboss.ErrOutside
	}
	life, maxLife, attack, err := h.worldBoss.StartFight(character.ID)
	if err != nil {
		return err
	}
	if err := h.openBossFight(ctx, character, life, maxLife, attack); err != nil {
		h.worldBoss.EndFight(character.ID, 0)
		h.worldBoss.Relieve(character.ID)
		return err
	}
	return nil
}

func (h *Handler) openBossFight(ctx *rtmp.RPCContext, character *domainchar.Character, life, maxLife int64, attack float64) error {
	if character.CurrentHP <= 0 {
		character.CurrentHP, _ = h.itemService.EffectiveMax(ctx.Context, character)
		if err := h.characterRepo.Update(ctx.Context, character); err != nil {
			return err
		}
	}
	enemies := h.trialEnemies(trials.Floor{Level: worldboss.BossLevel, Boss: []int{worldboss.Hydra}})
	battle, err := h.combatService.StartPVEBattleWithRoster(context.Background(), []int64{character.ID}, worldboss.MapID, ctx.Connection.GetChannelID(), enemies, ctx.Connection.IsPlayerInFront())
	if err != nil {
		return err
	}
	var boss *combatdomain.Participant
	for _, participant := range battle.Participants {
		if participant.Side == combatdomain.SidePlayer {
			participant.Attack = int(float64(participant.Attack) * attack)
			participant.MagicAttack = int(float64(participant.MagicAttack) * attack)
			continue
		}
		boss = participant
		boss.MaxHP, boss.CurrentHP = int(maxLife), int(life)
	}
	battle.OnEnded = func(combatdomain.Side) {
		hurt := int64(0)
		if boss != nil {
			hurt = life - int64(max(boss.CurrentHP, 0))
		}
		h.endBossFight(character.ID, hurt)
	}
	h.openMenuBattle(ctx, character.ID, battle)
	return nil
}

func (h *Handler) endBossFight(characterID, hurt int64) {
	life, killed := h.worldBoss.EndFight(characterID, hurt)
	h.tellOnMap(h.worldBoss.Inside(), worldboss.MapID, "onBossHpChanged", life)
	if caller := h.callerOf(characterID); caller != nil && !killed && h.worldBoss.Open() {
		h.sendBossView(caller.Connection, characterID)
		_ = caller.Connection.SendCallback("onShowWbTimer")
	}
}

func (h *Handler) payBoss(ctx *rtmp.RPCContext, characterID, gold, silver int64) error {
	character, err := h.characterRepo.FindByID(ctx.Context, characterID)
	if err != nil {
		return err
	}
	if character.Gold < gold || character.Money < silver {
		return errBossMoney
	}
	character.Gold -= gold
	character.Money -= silver
	if err := h.characterRepo.Update(ctx.Context, character); err != nil {
		return err
	}
	return ctx.Connection.SendCallback("onUPP", map[string]interface{}{"gold": character.Gold, "money": character.Money})
}

func (h *Handler) RelieveWorldBoss(ctx *rtmp.RPCContext, _ []interface{}) (interface{}, error) {
	character, err := h.bossPlayer(ctx, "wbReliveNow")
	if err != nil {
		return nil, err
	}
	if err := h.worldBoss.CanRelieve(character.ID); err != nil {
		return h.refuseBoss(ctx, character.ID, err)
	}
	if err := h.payBoss(ctx, character.ID, worldboss.RelieveBy, 0); err != nil {
		return h.refuseBoss(ctx, character.ID, err)
	}
	h.worldBoss.Relieve(character.ID)
	_ = ctx.Connection.SendCallback("onClearTimer")
	return h.FightWorldBoss(ctx, nil)
}

func (h *Handler) CheerWorldBoss(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	character, err := h.bossPlayer(ctx, "wbStrongBattle")
	if err != nil {
		return nil, err
	}
	if len(args) < 1 {
		return nil, pkgerrors.ErrInvalidInput
	}
	kind, ok := parseIntArg(args[0])
	if !ok || (kind != cheerByGold && kind != cheerBySilver) {
		return nil, pkgerrors.ErrInvalidInput
	}
	if err := h.worldBoss.CanCheer(character.ID); err != nil {
		return h.refuseBoss(ctx, character.ID, err)
	}
	gold, silver := int64(worldboss.CheerGold), int64(0)
	if kind == cheerBySilver {
		gold, silver = 0, worldboss.CheerCoin
	}
	if err := h.payBoss(ctx, character.ID, gold, silver); err != nil {
		return h.refuseBoss(ctx, character.ID, err)
	}
	level, raised := h.worldBoss.Cheer(character.ID)
	message := "Cổ vũ thất bại"
	if raised {
		message = "Cổ vũ thành công, tấn công tăng lên"
	}
	_ = ctx.Connection.SendCallback("updateWbStrongLabel", level)
	return nil, ctx.Connection.SendCallback("onSystemSay", message)
}

func (h *Handler) AutoWorldBoss(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	character, err := h.bossPlayer(ctx, "wbAutoBattle")
	if err != nil {
		return nil, err
	}
	if len(args) < 2 {
		return nil, pkgerrors.ErrInvalidInput
	}
	auto, ok := args[1].(bool)
	if !ok {
		return nil, pkgerrors.ErrInvalidInput
	}
	h.worldBoss.SetAuto(character.ID, auto)
	return nil, nil
}
