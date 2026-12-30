// Fights with the bosses that stand on the maps. The fight carries the boss it is about, because its creatures have
// numbers of their own that also belong to other bosses. The boss counts as beaten in the channel of the fight.
package combat

import (
	"context"
	"fmt"

	appsb "mcgame-server/internal/application/scheduleboss"
	domainbossloot "mcgame-server/internal/domain/bossloot"
	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/scheduleboss"
	"mcgame-server/internal/gamedata"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const defaultTroopLevel = 10

func (s *Service) SetScheduleBossService(sb *appsb.Service) {
	s.scheduleBoss = sb
}

func (s *Service) MapBoss(nid int) (*scheduleboss.BossConfig, bool) {
	if s.scheduleBoss == nil {
		return nil, false
	}
	boss, ok := s.scheduleBoss.LookupConfig(nid)
	if !ok || !boss.StandsOnMap() {
		return nil, false
	}
	return boss, true
}

func (s *Service) StartMapBossBattle(ctx context.Context, roster []int64, boss *scheduleboss.BossConfig, mapID, channelID int, playerInFront bool) (*combat.Battle, error) {
	if boss == nil || boss.MapID != mapID {
		return nil, pkgerrors.ErrNotFound
	}
	alive, err := s.scheduleBoss.IsAlive(ctx, boss.NID, channelID)
	if err != nil {
		return nil, err
	}
	if !alive {
		return nil, pkgerrors.ErrNotFound
	}
	troop := NPCTroop(s.getGameDataManager(), boss.NID)
	if len(troop) == 0 {
		return nil, pkgerrors.ErrNotFound
	}
	battle, err := s.StartPVEBattleWithRoster(ctx, roster, mapID, channelID, troop, playerInFront)
	if err != nil {
		return nil, err
	}
	battle.BossCtx = &combat.BossContext{BossNID: boss.NID, Source: string(domainbossloot.SourceSchedule), Tier: string(boss.Tier)}
	return battle, nil
}

func NPCTroop(data *gamedata.Manager, nid int) []NPCTemplateData {
	if data == nil {
		return nil
	}
	rows := dungeonRows(nid, troopRows(nid, data.GetNpcCreaturesByNid(nid)))
	troop := make([]NPCTemplateData, 0, len(rows))
	for _, row := range rows {
		cid := int(row.Cid)
		creature := data.GetCreature(cid)
		if creature == nil {
			continue
		}
		level := int(row.Level)
		if level <= 0 {
			level = int(creature.UseLv)
		}
		if level <= 0 {
			level = defaultTroopLevel
		}
		member := WildCreatureStats(creature, level, int(row.BossFlag))
		member.ID = cid
		member.Exp = int(row.Exp)
		member.ExpMulti = row.ExpMulti
		if member.Name == "" {
			member.Name = fmt.Sprintf("Boss #%d", cid)
		}
		troop = append(troop, dungeonMember(nid, lineupMember(nid, handbookMember(nid, member))))
	}
	return troop
}

func (s *Service) reportMapBossKill(battle *combat.Battle) {
	if s.scheduleBoss == nil || battle.BossCtx == nil || battle.BossCtx.Source != string(domainbossloot.SourceSchedule) {
		return
	}
	var killerID int64
	for _, player := range battle.GetParticipantsBySide(combat.SidePlayer) {
		if player != nil && player.EntityType == combat.ParticipantTypeCharacter {
			killerID = player.EntityID
			break
		}
	}
	nid, channelID := battle.BossCtx.BossNID, battle.ChannelID
	go func() {
		if err := s.scheduleBoss.OnBossKilled(context.Background(), nid, channelID, killerID); err != nil {
			s.logger.Warn("beaten map boss not recorded", zap.Int("nid", nid), zap.Int("channel_id", channelID), zap.Error(err))
		}
	}()
}
