// Checks the dungeons against the original game data: the people stand on the maps of the dungeon, the quests
// follow one another, and every creature a quest hunts is in the troop of one of its bosses.
package dungeon

import (
	"encoding/json"
	"os"
	"slices"
	"strconv"
	"testing"
	"time"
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
	wild := rows(t, "TBL_MAP_CREATURE")
	for _, plan := range Plans() {
		for _, row := range wild {
			if slices.Contains(plan.Maps, number(row["mid"])) {
				troops[number(row["cid"])] = true
			}
		}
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

func TestEveryThingStandsInsideItsDungeon(t *testing.T) {
	people := map[int]map[string]any{}
	for _, row := range rows(t, "TBL_NPC") {
		people[number(row["id"])] = row
	}
	seen := map[int]bool{}
	for _, plan := range Plans() {
		for _, thing := range plan.Things() {
			npc, known := people[thing.NPC]
			floor := thing.Map
			if thing.InData() {
				floor = number(npc["posMapId"])
			}
			switch {
			case seen[thing.ID]:
				t.Errorf("%s: number %d used twice", plan.Name, thing.ID)
			case !known || !slices.Contains(plan.Maps, floor):
				t.Errorf("%s: npc %d stands on map %d", plan.Name, thing.NPC, floor)
			case !thing.InData() && (thing.X <= 0 || thing.Y <= 0 || thing.ID < firstThing || thing.ID >= firstThing+100*thingsPerGroup):
				t.Errorf("%s: npc %d has a wrong place or number", plan.Name, thing.NPC)
			case (thing.Kind == Gate || thing.Kind == Door) && !slices.Contains(append(slices.Clone(plan.Maps), number(people[plan.Gate]["posMapId"])), thing.To):
				t.Errorf("%s: gate %d leads to %d", plan.Name, thing.NPC, thing.To)
			case thing.After > 0 && !slices.Contains(plan.AllQuests(), thing.After):
				t.Errorf("%s: gate %d waits for quest %d", plan.Name, thing.NPC, thing.After)
			}
			seen[thing.ID] = true
		}
	}
}

func TestOneDoorOfLucTienCanhIsRightForAWholeWalk(t *testing.T) {
	plan, _ := AtGate(969)
	began := time.Date(2026, 12, 30, 19, 5, 0, 0, time.UTC)
	doors := map[int]bool{}
	for hour := range 5 {
		doors[plan.RightDoor(began.Add(time.Duration(hour)*time.Hour))] = true
	}
	if len(doors) != 5 || doors[0] || plan.RightDoor(began) != plan.RightDoor(began.Add(20*time.Minute)) {
		t.Errorf("doors %v", doors)
	}
}
