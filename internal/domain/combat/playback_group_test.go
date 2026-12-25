// Open-sourced by BaoLT

// Skills on several targets keep what they did to each target when they are cut into steps for the client.
package combat

import "testing"

func groupCast(target int, damage int, hp int, miss bool) *BattleAction {
	return &BattleAction{
		ActorID: "1", ActorPosition: 10, TargetID: string(rune('a' + target)), TargetPosition: target,
		ActionType: ActionTypeSkill, SkillID: 5, Damage: damage, TargetNewHP: hp, IsMiss: miss,
	}
}

func TestBuildPlaybackRounds_GroupHealTellsEveryTarget(t *testing.T) {
	first, second := groupCast(10, -50, 150, false), groupCast(11, -70, 270, false)
	first.SkillName = "Heal"
	second.TargetState = map[string]interface{}{stateBuffAdd: map[string]interface{}{"id": 9}}

	rounds := BuildPlaybackRounds([]*BattleAction{first, second})

	if len(rounds) != 1 || len(rounds[0]) != 2 {
		t.Fatalf("rounds = %#v, want one step with both targets", rounds)
	}
	if rounds[0][0]["bid"] != 7 || rounds[0][1]["bid"] != behaviorNothing {
		t.Fatalf("bids = %v and %v, want one cast", rounds[0][0]["bid"], rounds[0][1]["bid"])
	}
	for index, want := range []int{150, 270} {
		if got := rounds[0][index]["tSObj"].(map[string]interface{})["rHp"]; got != want {
			t.Fatalf("target %d rHp = %v, want %d", index, got, want)
		}
	}
	if rounds[0][1]["tSObj"].(map[string]interface{})[stateBuffAdd] == nil {
		t.Fatal("the state of the second target is lost")
	}
}

func TestBuildPlaybackRounds_GroupStrikeShowsTheOneItMissed(t *testing.T) {
	hit, miss := groupCast(0, 30, 70, false), groupCast(2, 0, 0, true)
	hurt := &BattleAction{ActorID: hit.TargetID, ActorPosition: 0, TargetID: "1", TargetPosition: 10, ActionType: ActionTypeHurt}

	rounds := BuildPlaybackRounds([]*BattleAction{hit, hurt, miss})

	if len(rounds) != 2 || len(rounds[1]) != 2 {
		t.Fatalf("rounds = %#v, want the cast and one step for both targets", rounds)
	}
	dodge := rounds[1][1]
	if dodge["bid"] != behaviorDodge || dodge["sid"] != 2 {
		t.Fatalf("second target = %#v, want it to step aside", dodge)
	}
}
