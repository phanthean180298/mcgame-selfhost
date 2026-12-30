// The bosses of the dungeons keep the health Phan chose, and nothing else of them changes.
package combat

import (
	"testing"

	"mcgame-server/internal/application/dungeon"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestDungeonBossHasTheHealthPhanChose(t *testing.T) {
	for _, tc := range []struct{ nid, flag, life int }{
		{684, 1, 97620}, {689, 1, 97620}, {689, 2, 58572}, {684, 0, 7}, {706, 1, 7},
	} {
		got := dungeonMember(tc.nid, NPCTemplateData{BossFlag: tc.flag, Life: 7, Attack: 9, Defense: 5})
		if got.Life != tc.life || got.Attack != 9 || got.Defense != 5 {
			t.Errorf("npc %d flag %d: %+v, want life %d and the rest unchanged", tc.nid, tc.flag, got, tc.life)
		}
	}
}

func TestEveryDungeonBossHasItsHealth(t *testing.T) {
	for _, plan := range dungeon.Plans() {
		for _, boss := range plan.Bosses {
			if handbookTroops[dungeonBosses[boss]].boss.life == 0 {
				t.Errorf("%s: boss %d has no health", plan.Name, boss)
			}
		}
	}
}

func TestDungeonTroopIsBuiltWithTheChosenHealth(t *testing.T) {
	manager := gamedata.NewManager(nil, zap.NewNop())
	loadRows(t, manager, models.TableCreature, models.CreatureTemplate{ID: 321, AttStrength: 1, Life: 10000}, models.CreatureTemplate{ID: 322, AttStrength: 1, Life: 10000})
	loadRows(t, manager, models.TableNpcCreature,
		models.NpcCreatureTemplate{ID: 1, Nid: 689, Cid: 321, Level: 60, BossFlag: 1},
		models.NpcCreatureTemplate{ID: 2, Nid: 689, Cid: 322, Level: 60, BossFlag: 2})
	troop := NPCTroop(manager, 689)
	if len(troop) != 2 {
		t.Fatalf("%d members, want 2", len(troop))
	}
	want := map[int]int{321: 97620, 322: 58572}
	for _, member := range troop {
		if member.Life != want[member.ID] {
			t.Errorf("creature %d: life %d, want %d", member.ID, member.Life, want[member.ID])
		}
	}
}
