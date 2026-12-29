// Health of the monsters on the maps, held against the numbers players of the original wrote down in 2010.
package combat

import (
	"testing"

	"mcgame-server/internal/gamedata/models"
)

func wildCreature(id int, stamina, talent float64) *models.CreatureTemplate {
	creature := &models.CreatureTemplate{AttStamina: stamina, AptStamina: talent, GrowBase: 0.8, Life: 3500, AttStrength: 10}
	creature.ID = int64(id)
	return creature
}

func TestWildMonsterRuleStaysNearThePublishedList(t *testing.T) {
	const unlisted, atMost = 0, 2.5
	for _, listed := range []struct {
		name            string
		level           int
		stamina, talent float64
		life            int
	}{
		{"octopus", 20, 60, 2500, 6442},
		{"snail", 30, 80, 3000, 9614},
		{"tree", 30, 100, 3000, 14689},
		{"flower", 40, 120, 2500, 21421},
		{"bear", 45, 160, 3500, 23935},
		{"yaksha", 50, 140, 3000, 38462},
		{"giant", 60, 200, 3000, 65535},
	} {
		got := WildCreatureStats(wildCreature(unlisted, listed.stamina, listed.talent), listed.level, strongMonsterFlag).Life
		if ratio := float64(got) / float64(listed.life); ratio > atMost || ratio < 1/atMost {
			t.Errorf("%s at level %d: %d HP, the list has %d", listed.name, listed.level, got, listed.life)
		}
	}
}

func TestPublishedHealthIsUsedAsItIs(t *testing.T) {
	if got := WildCreatureStats(wildCreature(181, 15, 2000), 5, strongMonsterFlag).Life; got != 1484 {
		t.Errorf("the rainbow chicken has %d HP, want 1484", got)
	}
	if got := WildCreatureStats(wildCreature(treeHoleBossID, 250, 4000), 60, treeHoleBossMapFlag).Life; got != 100000 {
		t.Errorf("the boss of the tree hole has %d HP, want 100000", got)
	}
}

func TestBossKeepsTheOlderRule(t *testing.T) {
	creature := wildCreature(0, 9, 2300)
	if boss, plain := WildCreatureStats(creature, 60, 1), CalculateCreatureStats(creature, 60); boss.Life != plain.Life || boss.MaxMP != plain.MaxMP {
		t.Errorf("a boss keeps %d HP, got %d", plain.Life, boss.Life)
	}
}

func TestUnlistedMonsterNeverGetsMoreHealth(t *testing.T) {
	creature := wildCreature(0, 9, 2300)
	for level := 1; level <= 160; level++ {
		if wild, old := WildCreatureStats(creature, level, 0), CalculateCreatureStats(creature, level); wild.Life > old.Life || wild.Attack != old.Attack {
			t.Fatalf("level %d: %d HP, had %d", level, wild.Life, old.Life)
		}
	}
	strong := WildCreatureStats(creature, 60, 0)
	if weak := NormalizeEncounterTemplateForPlayer(strong, 20); weak.Life > strong.Life {
		t.Errorf("a weaker copy has %d HP, the monster %d", weak.Life, strong.Life)
	}
}

func TestStrongMonsterHasALowestHealthByLevel(t *testing.T) {
	helper := wildCreature(0, 10, 1100)
	for _, want := range []struct{ level, low, high int }{{112, 55000, 56500}, {160, 97000, 98500}} {
		if got := WildCreatureStats(helper, want.level, strongMonsterFlag).Life; got < want.low || got > want.high {
			t.Errorf("a strong helper of level %d has %d HP, want %d to %d", want.level, got, want.low, want.high)
		}
	}
	if got := WildCreatureStats(helper, 160, 0).Life; got >= 97000 {
		t.Errorf("an ordinary monster has %d HP, the lowest health is for strong ones only", got)
	}
	if got := WildCreatureStats(helper, 20, strongMonsterFlag).Life; got >= 3000 {
		t.Errorf("a strong monster of level 20 has %d HP, the lowest health starts at level %d", got, strongFloorFrom)
	}
	tough := wildCreature(0, 340, 3500)
	if got := WildCreatureStats(tough, 115, strongMonsterFlag).Life; got < 200000 {
		t.Errorf("a tough strong monster has %d HP, the rule must not lower it", got)
	}
}

func TestMapBossUpToLevel45HasTheHealthOfTheList(t *testing.T) {
	for _, boss := range []struct {
		id, level, life int
		stamina, talent float64
	}{
		{348, 5, 1484, 15, 2000}, {354, 30, 14689, 65, 2000}, {361, 40, 21421, 85, 2500}, {360, 45, 38462, 125, 2500},
	} {
		creature := wildCreature(boss.id, boss.stamina, boss.talent)
		if got := WildCreatureStats(creature, boss.level, mapBossFlag).Life; got != boss.life {
			t.Errorf("boss %d has %d HP, the list has %d", boss.id, got, boss.life)
		}
		if got := WildCreatureStats(creature, boss.level, strongMonsterFlag).Life; got <= 0 || got > boss.life {
			t.Errorf("a helper of boss %d has %d HP, the boss %d", boss.id, got, boss.life)
		}
	}
}
