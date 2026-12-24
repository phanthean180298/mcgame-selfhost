// Opens the fight of one palace of the star dungeon. The monsters have the character level that the
// star of the same palace and level asks for, 80 for the first level and 5 more for each next one.
package combat

import (
	"context"

	appcombat "mcgame-server/internal/application/combat"
	appstarinstance "mcgame-server/internal/application/starinstance"
	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

const (
	palaceBossFlag  = 1
	normalEndReport = 0
	palaceEndReport = 1
)

func (h *Handler) PalaceRoster(ctx *rtmp.RPCContext, characterID int64) []int64 {
	mapID, _ := ctx.Connection.GetSceneInfo()
	return h.eligibleBattleRoster(ctx.Context, characterID, mapID)
}

func (h *Handler) StartPalaceFight(ctx *rtmp.RPCContext, roster []int64, sid, level int) error {
	if len(roster) == 0 {
		return pkgerrors.ErrInvalidInput
	}
	enemies, err := h.palaceEnemies(ctx.Context, roster[0], sid, level)
	if err != nil {
		return err
	}
	mapID, _ := ctx.Connection.GetSceneInfo()
	battle, err := h.combatService.StartPVEBattleWithRoster(ctx.Context, roster, mapID,
		ctx.Connection.GetChannelID(), enemies, ctx.Connection.IsPlayerInFront())
	if err != nil {
		return err
	}
	battle.BattleType = combatdomain.BattleTypeStarInstance
	battle.WarMapSid = sid
	battle.WarMapLevel = level
	guardTwins(battle.Participants)
	h.notifyBattleStarted(battle)
	return nil
}

func guardTwins(participants []*combatdomain.Participant) {
	for _, enemy := range participants {
		if enemy == nil || !enemy.IsNPC {
			continue
		}
		physical, magic := appstarinstance.IsImmune(int(enemy.EntityID))
		if physical {
			enemy.RoundBuffs = append(enemy.RoundBuffs, immunity(combatdomain.EffectImmunePhysical))
		}
		if magic {
			enemy.RoundBuffs = append(enemy.RoundBuffs, immunity(combatdomain.EffectImmuneMagic))
		}
	}
}

func immunity(effect combatdomain.RoundEffect) combatdomain.RoundBuff {
	return combatdomain.RoundBuff{Cycle: 1, Rounds: 1, Effect: effect, Percent: 100, Chance: 100}
}

func (h *Handler) palaceEnemies(ctx context.Context, characterID int64, sid, level int) ([]appcombat.NPCTemplateData, error) {
	palace, ok := appstarinstance.PalaceOf(sid)
	if !ok || h.gameData == nil {
		return nil, pkgerrors.ErrInvalidInput
	}
	star := h.gameData.FindStarsTemplateByTypeAndLevel(sid, level)
	if star == nil {
		return nil, pkgerrors.ErrNotFound
	}
	enemies := make([]appcombat.NPCTemplateData, 0, len(palace.Bosses)+len(palace.Guards))
	for _, id := range palace.Bosses {
		boss, err := h.combatService.BuildCreatureTemplateAtLevel(ctx, characterID, id, int(star.ReqLevel))
		if err != nil {
			return nil, err
		}
		boss.BossFlag = palaceBossFlag
		enemies = append(enemies, boss)
	}
	for _, id := range palace.Guards {
		guard, err := h.combatService.BuildCreatureTemplateAtLevel(ctx, characterID, id, int(star.ReqLevel))
		if err != nil {
			return nil, err
		}
		enemies = append(enemies, guard)
	}
	return enemies, nil
}

func endReportType(battle *combatdomain.Battle) int {
	if battle.BattleType == combatdomain.BattleTypeStarInstance {
		return palaceEndReport
	}
	return normalEndReport
}
