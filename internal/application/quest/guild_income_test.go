package quest

import "testing"

func TestGuildRoundsPayTheGuildMoreEachRound(t *testing.T) {
	total := loopBonusFor(guildLoop, 1).guild
	if total.Experience != 320 || total.Funds != 200 || total.Contribution != 50 {
		t.Fatalf("first round %+v", total)
	}
	for round := 2; round <= 15; round++ {
		total = sumIncome(total, loopBonusFor(guildLoop, round).guild)
	}
	if total.Experience != 38400 || total.Funds != 24000 || total.Contribution != 6000 || total.Reason != guildQuestReason {
		t.Fatalf("a day %+v", total)
	}
	if other := loopBonusFor(practiceLoop, 5).guild; other.Reason != "" {
		t.Fatalf("another loop pays the guild: %+v", other)
	}
	if same := sumIncome(total, loopBonusFor(practiceLoop, 5).guild); same != total {
		t.Fatalf("changed by another loop: %+v", same)
	}
}
