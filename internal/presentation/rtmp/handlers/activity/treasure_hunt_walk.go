// Open-sourced by BaoLT

// What happens where the walker of the Secret Realm board stops, and the automatic walk. The original
// amounts are not in the client data: every stop with an event gives 10 points to the ranking and to the
// Explorer Medal, fights in the automatic walk are always won.
package activity

import (
	"context"
	"errors"
	"math/rand/v2"

	appcombat "mcgame-server/internal/application/combat"
	"mcgame-server/internal/application/maze"
	"mcgame-server/internal/application/treasurehunt"
	domainchar "mcgame-server/internal/domain/character"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	huntBills   = 2000
	huntExpRate = 0.2
)

var huntChests = map[int][]int{
	treasurehunt.KindSmall:  {275, 277, 279},
	treasurehunt.KindMiddle: {2335},
	treasurehunt.KindLarge:  {1652, 1653, 1654, 1655, 1656},
}

func (h *Handler) stopHunt(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	stop, state, err := h.hunt.Arrive(ctx.Context, character.ID)
	if errors.Is(err, treasurehunt.ErrChoice) {
		return nil, nil
	}
	if err != nil {
		return h.refuseHunt(ctx, character.ID, err)
	}
	if stop.Kind != treasurehunt.KindNothing {
		h.scoreHunt(ctx.Context, character.ID, stop)
	}
	err = h.settleHunt(ctx, character, stop, state)
	if stop.Ended {
		_ = ctx.Connection.SendCallback("onSetSecTreaHuntAutoPlay", false)
	}
	return nil, err
}

func (h *Handler) scoreHunt(ctx context.Context, characterID int64, stop treasurehunt.Stop) {
	week := h.scores.Week()
	if err := h.scores.Add(ctx, characterID, huntScoreBoard, week, treasurehunt.CellScore); err != nil {
		h.logger.Error("treasure hunt score not saved", zap.Int64("character_id", characterID), zap.Error(err))
	}
	if stop.Seconds > 0 {
		if err := h.scores.Lowest(ctx, characterID, huntSpeedBoard, week, stop.Seconds); err != nil {
			h.logger.Error("treasure hunt time not saved", zap.Int64("character_id", characterID), zap.Error(err))
		}
	}
	if h.explorerMedalSvc == nil {
		return
	}
	if err := h.explorerMedalSvc.AddScore(ctx, characterID, treasurehunt.CellScore); err != nil {
		h.logger.Error("explorer medal points not saved", zap.Int64("character_id", characterID), zap.Error(err))
	}
}

func (h *Handler) settleHunt(ctx *rtmp.RPCContext, character *domainchar.Character, stop treasurehunt.Stop, state treasurehunt.State) error {
	value := 0
	switch stop.Kind {
	case treasurehunt.KindSmall, treasurehunt.KindMiddle, treasurehunt.KindLarge:
		choices := huntChests[stop.Kind]
		value = choices[rand.IntN(len(choices))]
		h.giveGameItem(ctx, character.ID, value, 1)
	case treasurehunt.KindFight, treasurehunt.KindElite:
		if !stop.Auto {
			return h.startHuntBattle(ctx, character, stop.Kind)
		}
		stop.Kind, value = treasurehunt.KindFight, 1
	case treasurehunt.KindPortal, treasurehunt.KindSpring:
		value = stop.Cell
	case treasurehunt.KindSilver:
		value = huntBills
		character.MoneyBind += huntBills
		if err := h.characterRepo.Update(ctx.Context, character); err != nil {
			return err
		}
		_ = ctx.Connection.SendCallback("onUPP", map[string]interface{}{"moneyBind": character.MoneyBind})
	case treasurehunt.KindExp:
		value = int(float64(baseExp(character.Level)) * huntExpRate)
		h.giveMazeExp(ctx, character.ID, huntExpRate)
	}
	if state.Effect != 0 {
		h.freeHuntLater(character.ID, state)
		return ctx.Connection.SendCallback("onSetSecTreaHuntCanPlay", false, state.Effect)
	}
	return ctx.Connection.SendCallback("onSetSecTreaHuntPlayStop", stop.Kind, value)
}

func (h *Handler) startHuntBattle(ctx *rtmp.RPCContext, character *domainchar.Character, kind int) error {
	connection := ctx.Connection
	if character.CurrentHP <= 0 || connection.IsInBattle() || h.combatService == nil || h.gameData == nil {
		h.huntBattleEnded(connection, character.ID, false)
		return nil
	}
	event := maze.EventMonsters
	if kind == treasurehunt.KindElite {
		event = maze.EventElite
	}
	enemies := []appcombat.NPCTemplateData{}
	for _, id := range mazeMonsters[event] {
		creature := h.gameData.GetCreature(id)
		if creature == nil {
			continue
		}
		enemy := appcombat.CalculateCreatureStats(creature, character.Level)
		enemy.ID, enemy.Name = id, plainMonsterName(enemy.Name)
		enemies = append(enemies, enemy)
	}
	battle, err := h.combatService.StartPVEBattleWithMultipleEnemies(context.Background(), character.ID, 0, connection.GetChannelID(), enemies, connection.IsPlayerInFront())
	if err != nil {
		h.huntBattleEnded(connection, character.ID, false)
		return err
	}
	battle.OnEnded = func(winner combatdomain.Side) {
		h.huntBattleEnded(connection, character.ID, winner == combatdomain.SidePlayer)
	}
	h.openMenuBattle(ctx, character.ID, battle)
	return nil
}

func (h *Handler) huntBattleEnded(connection *rtmp.Connection, characterID int64, won bool) {
	result := 1
	if !won {
		result = 0
		state, err := h.hunt.Wound(context.Background(), characterID)
		if err != nil {
			h.logger.Error("treasure hunt wound not saved", zap.Int64("character_id", characterID), zap.Error(err))
			return
		}
		h.freeHuntLater(characterID, state)
	}
	_ = connection.SendCallback("onSetSecTreaHuntPlayStop", treasurehunt.KindFight, result)
}

func (h *Handler) startHuntAuto(ctx *rtmp.RPCContext, character *domainchar.Character, args []interface{}) (interface{}, error) {
	numbers, err := fairNumbers(args, 1)
	if err != nil {
		return nil, err
	}
	if _, err := h.hunt.StartAuto(ctx.Context, character.ID, numbers[0]); err != nil {
		_ = ctx.Connection.SendCallback("onSetSecTreaHuntAutoPlay", false)
		return h.refuseHunt(ctx, character.ID, err)
	}
	return nil, ctx.Connection.SendCallback("onSetSecTreaHuntAutoPlay", true)
}

func (h *Handler) stopHuntAuto(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	state, err := h.hunt.StopAuto(ctx.Context, character.ID)
	if err != nil {
		return h.refuseHunt(ctx, character.ID, err)
	}
	if state.Effect != 0 {
		h.freeHuntLater(character.ID, state)
	}
	return nil, ctx.Connection.SendCallback("onSetSecTreaHuntAutoPlay", false)
}

func (h *Handler) stepHuntAuto(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	steps, _, err := h.hunt.AutoRoll(ctx.Context, character.ID, false)
	if err != nil {
		return h.refuseHunt(ctx, character.ID, err)
	}
	return nil, h.sendHuntAutoStep(ctx, steps)
}

func (h *Handler) sendHuntAutoStep(ctx *rtmp.RPCContext, steps int) error {
	_ = ctx.Connection.SendCallback("onSetSecTreaHuntCanPlay", true, 0)
	return ctx.Connection.SendCallback("onSecTreaHuntAutoPlay", steps)
}

func (h *Handler) priceHuntHurry(ctx *rtmp.RPCContext, _ *domainchar.Character, _ []interface{}) (interface{}, error) {
	return nil, ctx.Connection.SendCallback("onSetSecTreaHuntGold", treasurehunt.HurryGold)
}

func (h *Handler) hurryHuntAuto(ctx *rtmp.RPCContext, character *domainchar.Character, _ []interface{}) (interface{}, error) {
	steps := 0
	err := h.payGame(ctx, character, treasurehunt.HurryGold, func() (err error) {
		steps, _, err = h.hunt.AutoRoll(ctx.Context, character.ID, true)
		return err
	})
	if err != nil {
		return h.refuseHunt(ctx, character.ID, err)
	}
	return nil, h.sendHuntAutoStep(ctx, steps)
}
