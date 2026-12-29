package combat

import (
	"fmt"
	"slices"
	"testing"

	domaincombat "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const oldTroopSize = 5

var readTroops = map[int]struct {
	level   int
	members string
}{
	2262: {95, "1882:467038 9x1885:120428"},
	2263: {95, "1883:467038 9x1886:129030"},
	2264: {110, "1884:821201 9x1887:177346"},
	2269: {115, "1915:989336 1x1916:268717 1x1917:89572 2x1918:223931 3x1919:88470 2x1920:87372"},
	2270: {115, "1921:1190595 4x1922:201460 5x1923:206645"},
	2271: {90, "1924:386400 9x1925:105664"},
	2272: {125, "1926:1431133 3x1927:266037 3x1928:266037 3x1929:266037"},
	2273: {135, "1930:2460375 9x1931:464276"},
	2274: {140, "1932:5836069 9x1933:739626"},
	2275: {150, "2012:50625000 1x2013:50625000"},
	2468: {160, "2196:196608000"},
	2567: {160, "2285:1343488000 1x2284:1343488000 8x2283:190208234"},
	2568: {160, "2286:1507328000 1x2286:1507328000 6x2289:634027447 2x2288:634027447"},
}

func highBossData(t *testing.T) *gamedata.Manager {
	t.Helper()
	manager := gamedata.NewManager(nil, zap.NewNop())
	creatures, rows, seen := []any{}, []any{}, map[int]bool{}
	id := 0
	for nid, lineup := range handbookLineups {
		for _, member := range append([]lineupRow{lineup.boss}, lineup.helpers...) {
			if !seen[member.creature] {
				seen[member.creature] = true
				creatures = append(creatures, models.CreatureTemplate{ID: int64(member.creature), AttStrength: 1, Life: 10000})
			}
		}
		for flag := range oldTroopSize {
			id++
			rows = append(rows, models.NpcCreatureTemplate{
				ID: int64(id), Nid: float64(nid), Cid: float64(lineup.boss.creature), Level: 170, BossFlag: float64(min(flag+1, 2)), Exp: 20000, ExpMulti: 1,
			})
		}
	}
	loadRows(t, manager, models.TableCreature, creatures...)
	loadRows(t, manager, models.TableNpcCreature, rows...)
	return manager
}

func troopWords(troop []NPCTemplateData) string {
	words := fmt.Sprintf("%d:%d", troop[0].ID, troop[0].Life)
	for start := 1; start < len(troop); {
		end := start
		for end < len(troop) && troop[end].ID == troop[start].ID && troop[end].Life == troop[start].Life {
			end++
		}
		words += fmt.Sprintf(" %dx%d:%d", end-start, troop[start].ID, troop[start].Life)
		start = end
	}
	return words
}

func TestHighBossTroopsStayAsReadOnTheServerOfReference(t *testing.T) {
	manager := highBossData(t)
	if len(handbookLineups) != len(readTroops) {
		t.Errorf("%d lineups, %d were read", len(handbookLineups), len(readTroops))
	}
	for nid, want := range readTroops {
		troop := NPCTroop(manager, nid)
		if len(troop) == 0 {
			t.Errorf("boss %d has no troop", nid)
			continue
		}
		if got := troopWords(troop); got != want.members {
			t.Errorf("boss %d: %s, want %s", nid, got, want.members)
		}
		experience := 0
		for index, member := range troop {
			if member.Level != want.level || (member.BossFlag == bossMark) != (index == 0) || member.MaxMP < usualMana || member.Attack <= 1 {
				t.Errorf("boss %d member %d: level %d flag %d MP %d attack %d", nid, index, member.Level, member.BossFlag, member.MaxMP, member.Attack)
			}
			if scaled := member.DamageScale == highBossScale; scaled != scaledHighBosses[nid] {
				t.Errorf("boss %d member %d: damage scale %v", nid, index, member.DamageScale)
			}
			experience += member.Exp
		}
		if lost := oldTroopSize*20000 - experience; lost < 0 || lost > len(troop) {
			t.Errorf("boss %d gives %d experience, want that of the old troop", nid, experience)
		}
	}
}

func TestHighBossTroopsFitTheirSide(t *testing.T) {
	places := len(domaincombat.EnemyCharPositions) + len(domaincombat.EnemyPetPositions)
	for nid, lineup := range handbookLineups {
		if lineup.size() > places {
			t.Errorf("boss %d brings %d, the side holds %d", nid, lineup.size(), places)
		}
	}
}

func TestTheFourGodsKeepTheRowsOfTheData(t *testing.T) {
	rows := []*models.NpcCreatureTemplate{{ID: 1, Cid: 1888}, {ID: 2, Cid: 1892}}
	for nid := 2265; nid <= 2268; nid++ {
		if got := troopRows(nid, rows); !slices.Equal(got, rows) {
			t.Errorf("god %d lost its rows", nid)
		}
	}
}
