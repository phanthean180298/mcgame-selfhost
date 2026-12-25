package watch

import (
	"fmt"
	"testing"
	"time"
)

var (
	rules  = Rules{LongHours: 16, Score: 60}
	steady = Window{Calls: 200, Method: "npcFuncClick", Pauses: 200, Pause: 1500 * time.Millisecond, Steady: 0.98}
	uneven = Window{Calls: 100, Method: "clickNpc", Pauses: 90, Pause: 3 * time.Second, Steady: 0.1}
)

func after(judge *Judge, rounds int, rules Rules, players ...Player) []Suspicion {
	var found []Suspicion
	for i := range rounds {
		found = judge.Judge(start.Add(time.Duration(i)*Round), players, rules)
	}
	return found
}

func crew(size int, address string) []Player {
	var players []Player
	for i := range size {
		window := uneven
		window.Pauses += i
		players = append(players, Player{AccountID: fmt.Sprint("account", i), Address: address, Window: window})
	}
	return players
}

func TestJudge_AnEvenPaceIsReportedAfterTwentyMinutes(t *testing.T) {
	player := Player{AccountID: "a", Address: "203.0.113.7", Window: steady}
	if found := after(NewJudge(), 3, rules, player); len(found) != 0 {
		t.Fatalf("too early: %+v", found)
	}
	found := after(NewJudge(), 4, rules, player)
	if len(found) != 1 || found[0].Score != 60 || found[0].Evidence.SteadyMinutes != 20 || found[0].Evidence.PauseMs != 1500 {
		t.Fatalf("%+v", found)
	}
}

func TestJudge_OnePlayerWithAutoForTwoDaysIsLeftAlone(t *testing.T) {
	if found := after(NewJudge(), 2*24*12, rules, Player{AccountID: "a", Address: "203.0.113.7", Window: uneven}); len(found) != 0 {
		t.Fatalf("%+v", found)
	}
}

func TestJudge_ManyAccountsDoingTheSameAllDay(t *testing.T) {
	day := 16*12 + 1
	if found := after(NewJudge(), 20, rules, crew(4, "203.0.113.7")...); len(found) != 0 {
		t.Fatalf("after an hour: %+v", found)
	}
	if found := after(NewJudge(), day, rules, crew(4, "203.0.113.7")...); len(found) != 4 || found[0].Evidence.CrewSize != 4 {
		t.Fatalf("after a day: %+v", found)
	}
	if found := after(NewJudge(), day, rules, crew(4, "172.18.0.1")...); len(found) != 0 {
		t.Fatalf("an address hidden by Docker counted: %+v", found)
	}
	passed := Rules{LongHours: 16, Score: 60, Passed: map[string]bool{"203.0.113.7": true}}
	if found := after(NewJudge(), day, passed, crew(4, "203.0.113.7")...); len(found) != 0 {
		t.Fatalf("an address on the pass list counted: %+v", found)
	}
	if found := after(NewJudge(), day, rules, crew(2, "203.0.113.7")...); len(found) != 0 {
		t.Fatalf("two players counted: %+v", found)
	}
}

func TestJudge_ARestStartsTheDayAnew(t *testing.T) {
	judge := NewJudge()
	player := Player{AccountID: "a", Window: uneven}
	judge.Judge(start, []Player{player}, rules)
	judge.Judge(start.Add(10*time.Hour), []Player{player}, rules)
	if since := judge.habits["a"].since; !since.Equal(start.Add(10*time.Hour - Round)) {
		t.Fatalf("since %v", since)
	}
	if judge.Judge(start.Add(11*time.Hour), nil, rules); len(judge.habits) != 0 {
		t.Fatal("a player who left is still kept")
	}
}

func TestJudge_ZeroSwitchesItOff(t *testing.T) {
	if found := after(NewJudge(), 20, Rules{}, Player{AccountID: "a", Window: steady}); len(found) != 0 {
		t.Fatalf("%+v", found)
	}
}

func BenchmarkJudge_ThousandPlayers(b *testing.B) {
	judge := NewJudge()
	players := crew(1000, "203.0.113.7")
	for i := range players {
		players[i].Address = fmt.Sprintf("203.0.%d.%d", i/1000, i/4%250)
	}
	b.ReportAllocs()
	for i := range b.N {
		judge.Judge(start.Add(time.Duration(i)*Round), players, rules)
	}
}
