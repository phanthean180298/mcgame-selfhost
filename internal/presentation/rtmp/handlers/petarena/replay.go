// Watching a fight of the pet arena again. As in the original the client is put on its fight stage by
// onBattleReplay and then gets all steps at once, with the end mark behind the last one. Only the two owners
// may watch, and whoever was attacked sees the own team on the near side. Fights from before the films were
// kept, and films that were thrown away, have nothing to show.
package petarena

import (
	"maps"

	"mcgame-server/internal/domain/petarena"
	"mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap"
)

const (
	noteNoFilm     = "Trận này không còn bản ghi để xem lại"
	noteInOwnFight = "Bạn đang trong trận chiến, không thể xem."
)

func (h *Handler) SetFightCheck(inFight func(battleID string) bool) {
	h.inFight = inFight
}

func (h *Handler) ReplayPetFight(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	if err := ensureArgs(args, 1); err != nil {
		return nil, err
	}
	characterID, err := currentCharacterID(ctx)
	if err != nil {
		return nil, err
	}
	battleID, err := parseInt64Arg(args[0])
	if err != nil {
		return nil, err
	}
	if own := ctx.Connection.GetBattleID(); own != "" && h.inFight != nil && h.inFight(own) {
		return nil, ctx.Connection.SendCallback("onMidNote", noteInOwnFight)
	}
	battle, err := h.arenaService.GetBattle(ctx.Context, battleID)
	if err != nil {
		h.logger.Warn("Pet arena film not read", zap.Int64("battle_id", battleID), zap.Error(err))
		return nil, ctx.Connection.SendCallback("onMidNote", noteNoFilm)
	}
	opening, isShown := shownOpening(battle, characterID)
	if !isShown {
		return nil, ctx.Connection.SendCallback("onMidNote", noteNoFilm)
	}
	if err := ctx.Connection.SendCallback("onBattleReplay", opening); err != nil {
		return nil, err
	}
	return nil, ctx.Connection.SendCallback("onBattlePlayList", battle.Film.Steps)
}

func shownOpening(battle *petarena.ArenaBattle, watcherID int64) (map[string]interface{}, bool) {
	isAttacked := battle.DefenderID == watcherID
	if battle.Film == nil || !isAttacked && battle.AttackerID != watcherID {
		return nil, false
	}
	opening := maps.Clone(battle.Film.Opening)
	opening["guest"] = isAttacked
	return opening, true
}

func (h *Handler) ReplayPetPVEFight(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.ReplayPetFight(ctx, args)
}
