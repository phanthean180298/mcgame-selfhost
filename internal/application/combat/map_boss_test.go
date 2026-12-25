package combat

import (
	"context"
	"encoding/json"
	"testing"
	"time"

	appsb "mcgame-server/internal/application/scheduleboss"
	domaincharacter "mcgame-server/internal/domain/character"
	domaincombat "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/scheduleboss"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

type kill struct {
	nid, channel int
	rest         time.Duration
}

type bossBook struct {
	scheduleboss.StateRepo
	dead  map[[2]int]bool
	nids  []int
	kills chan kill
}

func (b *bossBook) ListAliveByChannel(_ context.Context, channel int) ([]scheduleboss.BossState, error) {
	alive := []scheduleboss.BossState{}
	for _, nid := range b.nids {
		if !b.dead[[2]int{nid, channel}] {
			alive = append(alive, scheduleboss.BossState{NID: nid, ChannelID: channel, IsAlive: true})
		}
	}
	return alive, nil
}

func (b *bossBook) MarkKilled(_ context.Context, nid, channel int, _ int64, next, now time.Time) (bool, error) {
	b.kills <- kill{nid, channel, next.Sub(now)}
	return true, nil
}

func loadRows[T any](t *testing.T, manager *gamedata.Manager, table string, items ...T) {
	t.Helper()
	rows := make([]json.RawMessage, 0, len(items))
	for _, item := range items {
		row, err := json.Marshal(item)
		if err != nil {
			t.Fatal(err)
		}
		rows = append(rows, row)
	}
	if err := manager.GetCache().LoadTable(table, rows); err != nil {
		t.Fatal(err)
	}
}

func TestMapBossFight(t *testing.T) {
	const boss, otherBoss, bossMap, charID = 706, 348, 4, 42
	ctx, logger := context.Background(), zap.NewNop()
	manager := gamedata.NewManager(nil, logger)
	loadRows(t, manager, models.TableCreature, models.CreatureTemplate{ID: otherBoss, Name: "Thất Sắc Kê", UseLv: 5, Life: 10})
	loadRows(t, manager, models.TableNpcCreature,
		models.NpcCreatureTemplate{ID: 1, Nid: boss, Cid: otherBoss, Level: 5, BossFlag: 1},
		models.NpcCreatureTemplate{ID: 2, Nid: boss, Cid: otherBoss, Level: 5, BossFlag: 2})
	config := func(nid int) scheduleboss.BossConfig {
		return scheduleboss.BossConfig{NID: nid, MapID: bossMap, Kind: scheduleboss.Ground, Tier: scheduleboss.TierNormal, IsActive: true}
	}
	book := &bossBook{dead: map[[2]int]bool{{boss, 2}: true}, nids: []int{boss, otherBoss}, kills: make(chan kill, 4)}
	bosses := appsb.New(book, appsb.NewConfigCache([]scheduleboss.BossConfig{config(boss), config(otherBoss)}), nil, nil, logger)
	chars := &testCharacterRepo{character: &domaincharacter.Character{ID: charID, Level: 10, MapID: bossMap, MaxHP: 100, CurrentHP: 100}}
	service := NewService(newTestBattleRepo(), &testBattleLogRepo{}, nil, chars, nil, &testPetRepo{}, logger)
	service.SetGameDataManager(manager)
	service.SetScheduleBossService(bosses)

	target, ok := service.MapBoss(boss)
	if !ok {
		t.Fatal("the boss stands on a map")
	}
	if _, err := service.StartMapBossBattle(ctx, []int64{charID}, target, bossMap+1, 0, true); err == nil {
		t.Fatal("a boss of another map cannot be fought")
	}
	if _, err := service.StartMapBossBattle(ctx, []int64{charID}, target, bossMap, 2, true); err == nil {
		t.Fatal("a beaten boss cannot be fought in its channel")
	}
	battle, err := service.StartMapBossBattle(ctx, []int64{charID}, target, bossMap, 0, true)
	if err != nil {
		t.Fatal(err)
	}
	if troop := battle.GetParticipantsBySide(domaincombat.SideEnemy); len(troop) != 2 {
		t.Fatalf("troop of %d, want 2", len(troop))
	}

	service.reportMapBossKill(battle)
	select {
	case got := <-book.kills:
		if got != (kill{boss, 0, time.Hour}) {
			t.Fatalf("recorded %+v", got)
		}
	case <-time.After(time.Second):
		t.Fatal("the kill in the first channel was not recorded")
	}

	battle.BossCtx = nil
	service.reportMapBossKill(battle)
	battle.BossCtx = &domaincombat.BossContext{BossNID: boss, Source: "daily"}
	service.reportMapBossKill(battle)
	select {
	case got := <-book.kills:
		t.Fatalf("an ordinary or a handbook fight must not touch the boss of the map, got %+v", got)
	case <-time.After(50 * time.Millisecond):
	}
}
