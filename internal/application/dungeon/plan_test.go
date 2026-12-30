// Checks the dungeons against the original game data: the people stand on the maps of the dungeon, the quests
// follow one another, and every creature a quest hunts is in the troop of one of its bosses.
package dungeon

import (
	"encoding/json"
	"os"
	"slices"
	"strconv"
	"testing"
)

const dataFolder = "../../../docs/database/game_data/"

func rows(t *testing.T, table string) []map[string]any {
	t.Helper()
	raw, err := os.ReadFile(dataFolder + table + ".json")
	if err != nil {
		t.Skipf("game data not here: %v", err)
	}
	var list []map[string]any
	if err := json.Unmarshal(raw, &list); err == nil {
		return list
	}
	var wrapped struct {
		Records []map[string]any `json:"records"`
	}
	if err := json.Unmarshal(raw, &wrapped); err != nil || len(wrapped.Records) == 0 {
		t.Fatalf("%s not read: %v", table, err)
	}
	return wrapped.Records
}

func number(value any) int {
	switch typed := value.(type) {
	case float64:
		return int(typed)
	case string:
		parsed, _ := strconv.ParseFloat(typed, 64)
		return int(parsed)
	}
	return 0
}

func TestDungeonsFollowTheOriginalData(t *testing.T) {
	people, quests := map[int]map[string]any{}, map[int]map[string]any{}
	for _, row := range rows(t, "TBL_NPC") {
		people[number(row["id"])] = row
	}
	for _, row := range rows(t, "TBL_QUEST") {
		quests[number(row["id"])] = row
	}
	before, hunted, troops := map[int][]int{}, map[int][]int{}, map[int]bool{}
	for _, row := range rows(t, "TBL_QUEST_PRE") {
		before[number(row["qid"])] = append(before[number(row["qid"])], number(row["itemId"]))
	}
	for _, row := range rows(t, "TBL_QUEST_REQUIRE") {
		if number(row["kind"]) == 2 {
			hunted[number(row["qid"])] = append(hunted[number(row["qid"])], number(row["itemId"]))
		}
	}
	for _, plan := range Plans() {
		for _, row := range rows(t, "TBL_NPC_CREATURE") {
			if slices.Contains(plan.Bosses, number(row["nid"])) {
				troops[number(row["cid"])] = true
			}
		}
		for _, boss := range plan.Bosses {
			if !slices.Contains(plan.Maps, number(people[boss]["posMapId"])) {
				t.Errorf("%s: boss %d stands outside", plan.Name, boss)
			}
		}
		for i, id := range plan.Quests {
			quest := quests[id]
			if number(quest["type"]) != 6 || number(quest["minLevel"]) != plan.MinLevel || !slices.Contains(plan.Maps, number(people[number(quest["startNpc"])]["posMapId"])) {
				t.Errorf("%s: quest %d does not fit", plan.Name, id)
			}
			if i > 0 && !slices.Contains(before[id], plan.Quests[i-1]) {
				t.Errorf("%s: quest %d does not follow %d", plan.Name, id, plan.Quests[i-1])
			}
			for _, creature := range hunted[id] {
				if !troops[creature] {
					t.Errorf("%s: creature %d of quest %d is in no troop", plan.Name, creature, id)
				}
			}
		}
		if _, ok := AtGate(plan.Gate); !ok || !plan.Finished([]int{plan.LastQuest()}) || plan.Finished(plan.Quests[:1]) {
			t.Errorf("%s: gate or end is wrong", plan.Name)
		}
	}
}
