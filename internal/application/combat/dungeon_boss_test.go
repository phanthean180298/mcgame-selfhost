// The bosses of the dungeons keep the health Phan chose, and nothing else of them changes.
package combat

import (
	"os"
	"regexp"
	"strconv"
	"testing"

	"mcgame-server/internal/application/dungeon"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestDungeonBossHasTheHealthPhanChose(t *testing.T) {
	for _, tc := range []struct{ nid, flag, life int }{
		{684, 1, 97620}, {689, 1, 97620}, {689, 2, 58572}, {684, 0, 7}, {706, 1, 7},
		{1624, 1, 69060}, {1621, 2, 41436}, {967, 1, 492660}, {967, 2, 295596}, {984, 1, 612000}, {984, 2, 367200},
		{1581, 1, 612000}, {1569, 2, 367200}, {1065, 1, 750000}, {1052, 2, 450000}, {1740, 1, 1554000}, {1741, 2, 932400},
	} {
		got := dungeonMember(tc.nid, NPCTemplateData{BossFlag: tc.flag, Life: 7, Attack: 9, Defense: 5})
		if got.Life != tc.life || got.Attack != 9 || got.Defense != 5 {
			t.Errorf("npc %d flag %d: %+v, want life %d and the rest unchanged", tc.nid, tc.flag, got, tc.life)
		}
	}
}

func TestEveryDungeonBossHasItsHealth(t *testing.T) {
	for _, plan := range dungeon.Plans() {
		for _, thing := range plan.Things() {
			if thing.Kind == dungeon.Fight && handbookTroops[dungeonBosses[thing.NPC].row].boss.life == 0 {
				t.Errorf("%s: boss %d has no health", plan.Name, thing.NPC)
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

func TestDungeonTroopsWithoutDataAreALeaderAndNine(t *testing.T) {
	for nid, troop := range dungeonBosses {
		members := 0
		for _, part := range troop.parts {
			members += part.count
		}
		if len(troop.parts) > 0 && (members != 10 || troop.parts[0].count != 1 || troop.level != len(dungeonRows(nid, nil))*troop.level/10) {
			t.Errorf("npc %d: %d members", nid, members)
		}
	}
	rows := dungeonRows(967, []*models.NpcCreatureTemplate{{Nid: 967, Cid: 634, BossFlag: 1}})
	if len(rows) != 1 || rows[0].Level != 90 {
		t.Errorf("troop of 967: %+v", rows)
	}
	kept := []*models.NpcCreatureTemplate{{Nid: 684, Cid: 317, Level: 60}}
	if got := dungeonRows(684, kept); got[0] != kept[0] {
		t.Error("a troop with levels in the data was changed")
	}
}

func TestEveryDungeonGoalCanBeReached(t *testing.T) {
	seed, err := os.ReadFile("../../../supabase/seeds/data_tbl_quest_require.sql")
	if err != nil {
		t.Fatal(err)
	}
	row := regexp.MustCompile(`(?m)^\t\((\d+), (\d+), (\d+), (\d+), -?\d+, (\d+), \d+\)[,;]$`)
	goatWolf := 718
	checked := 0
	for _, match := range row.FindAllStringSubmatch(string(seed), -1) {
		n := make([]int, 6)
		for i := 1; i < 6; i++ {
			n[i], _ = strconv.Atoi(match[i])
		}
		id, target, kind, count, quest := n[1], n[2], n[3], n[4], n[5]
		plan, inside := dungeon.WithQuest(quest)
		if id < 9033 || !inside {
			continue
		}
		checked++
		found := 0
		for _, thing := range plan.Things() {
			switch {
			case kind == 1 && thing.Kind == dungeon.Gift && thing.Item == target, kind == 5 && thing.Kind == dungeon.Touch && thing.NPC == target:
				found++
			case kind == 2 && thing.Kind == dungeon.Fight:
				for _, part := range dungeonBosses[thing.NPC].parts {
					if part.creature == target {
						found += part.count
					}
				}
			}
		}
		isWild := target == goatWolf || target == 2825
		if found < count && !isWild {
			t.Errorf("quest %d: %d of %d for goal %d", quest, found, count, target)
		}
	}
	if checked != 34 {
		t.Errorf("%d goals checked", checked)
	}
}
