package combat

import (
	"math"
	"testing"

	"mcgame-server/internal/domain/activity"
	domaincombat "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/skill"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func TestHandbookTableCoversEveryBoss(t *testing.T) {
	configs := activity.BossDailyConfigs
	if len(handbookTroops) != len(configs) {
		t.Errorf("%d bosses in the table, %d in the handbook", len(handbookTroops), len(configs))
	}
	for nid := range configs {
		troop, ok := handbookTroops[nid]
		if !ok || troop.boss.life <= 0 || troop.helper.life <= 0 {
			t.Errorf("boss %d has no health for its troop", nid)
		}
		for _, row := range []handbookStrength{troop.boss, troop.helper} {
			if (row.attack > 0) != (row.magic > 0) {
				t.Errorf("boss %d has only one of attack and magic", nid)
			}
		}
	}
}

func TestHandbookMemberScalesOnlyHighBossesFromMaChien(t *testing.T) {
	for _, tc := range []struct {
		name            string
		nid, flag, life int
		scale           float64
	}{
		{"common boss", 2216, 1, 31080, 0},
		{"common helper", 2216, 2, 18648, 0},
		{"high boss below Ma Chiến", 2263, 1, 280223, 0},
		{"Ma Chiến", 2264, 1, 739081, highBossScale},
		{"Buli", 2567, 1, 2015232000, highBossScale},
		{"helper of Mehdi", 2275, 2, 75937500, highBossScale},
		{"boss of a map", 706, 1, 7, 0},
	} {
		got := handbookMember(tc.nid, NPCTemplateData{BossFlag: tc.flag, Life: 7, Attack: 9})
		if got.Life != tc.life || got.DamageScale != tc.scale {
			t.Errorf("%s: life %d scale %v, want %d and %v", tc.name, got.Life, got.DamageScale, tc.life, tc.scale)
		}
	}
}

func TestHandbookTroopHitsAsTheTableTimesTheScale(t *testing.T) {
	manager := gamedata.NewManager(nil, zap.NewNop())
	loadRows(t, manager, models.TableCreature, models.CreatureTemplate{ID: 2012, AttStrength: 1, Life: 10000})
	loadRows(t, manager, models.TableNpcCreature, models.NpcCreatureTemplate{ID: 1, Nid: 2275, Cid: 2012, Level: 150, BossFlag: 2})
	troop := NPCTroop(manager, 2275)
	if len(troop) != 1 {
		t.Fatalf("%d members, want 1", len(troop))
	}
	helper := &domaincombat.Participant{EntityType: domaincombat.ParticipantTypeCreature, Level: troop[0].Level, IsAlive: true}
	applyTemplateStats(helper, troop[0])
	helper.Critical, helper.Defy = 0, 0
	character := &domaincombat.Participant{EntityType: domaincombat.ParticipantTypeCharacter, Level: 53, Defense: 1436, MaxHP: 19231, CurrentHP: 19231, IsAlive: true}

	total, rounds := 0, 4000
	for range rounds {
		total += domaincombat.CalculateDamage(helper, character, &skill.SkillTemplate{Multiplier: 1}).Damage
	}

	measured := 1497000.0 / 2
	got := float64(total) / float64(rounds)
	if math.Abs(got/(measured*highBossScale)-1) > 0.1 {
		t.Errorf("mean hit %.0f, want about %.0f", got, measured*highBossScale)
	}
}
