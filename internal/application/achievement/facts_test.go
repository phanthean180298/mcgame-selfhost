// Open-sourced by BaoLT

package achievement

import (
	"testing"
	"time"

	domainachievement "mcgame-server/internal/domain/achievement"
)

func TestFactsOfCounters(t *testing.T) {
	all := gather(map[string]int64{"level": 5}, []domainachievement.Count{
		{Kind: "fish", Subject: 7, N: 3}, {Kind: "fish", Subject: 8, N: 4}, {Kind: "req", Subject: 11, N: 900},
		{Kind: "day.steal", Subject: 20261230, N: 2}, {Kind: "day.steal", Subject: 20261231, N: 9}, {Kind: "day.steal", Subject: 20270101, N: 1}, {Kind: "day.steal", Subject: 20270103, N: 1},
	})
	for fact, want := range map[string]int64{"level": 5, "fish:7": 3, "fish+": 7, "fish#": 2, "day.steal^": 9} {
		if all.values[fact] != want {
			t.Errorf("%s = %d, want %d", fact, all.values[fact], want)
		}
	}
	if all.met[11] != 900 {
		t.Error("time of a met requirement is lost")
	}
	if got := all.longestRun("day.steal", 1); got != 3 {
		t.Errorf("run over new year = %d", got)
	}
	if got := all.longestRun("day.steal", 2); got != 2 {
		t.Errorf("run of days with two = %d", got)
	}
}

func TestEveryNeedsAll(t *testing.T) {
	gods := every(1, fourGods...)
	all := facts{values: map[string]int64{"kill:141": 5, "kill:142": 1, "kill:143": 1}}
	if gods.value(all) >= gods.need {
		t.Fatal("three of four gods are not enough")
	}
	all.values["kill:144"] = 1
	if gods.value(all) < gods.need {
		t.Fatal("all four gods are beaten")
	}
}

func TestPalaceRulesFollowTheOrderOfTheRows(t *testing.T) {
	for id, fact := range map[int]string{426: "palace:1:9", 437: "palace:1:3", 438: "palace:6:3", 449: "palace:6:9", 450: "palace:12:3", 461: "palace:12:9", 463: "palace:6:9", 464: "palace:12:9", 486: "palace:12:3", 487: "palace:12:9", 498: "palace:12:3"} {
		if rules[id].facts[0] != fact {
			t.Errorf("requirement %d asks %s, want %s", id, rules[id].facts[0], fact)
		}
	}
}

func TestDayNumber(t *testing.T) {
	if got := dayNumber(time.Date(2026, 1, 5, 1, 0, 0, 0, time.UTC)); got != 20260105 {
		t.Fatal(got)
	}
}
