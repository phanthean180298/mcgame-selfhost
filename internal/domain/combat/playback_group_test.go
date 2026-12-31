// Open-sourced by BaoLT

// Skills on several targets keep what they did to each target when they are cut into steps for the client.
package combat

import (
	"testing"

	"mcgame-server/internal/domain/skill"
)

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

func TestBuildPlaybackRounds_EveryBlowOfAnAreaChainIsACastOfItsOwn(t *testing.T) {
	tp, hero, foe := effectBattle(t)
	second := NewParticipant("3", "second", SideEnemy, true)
	second.Position = foe.Position + 1
	tp.battle.AddParticipant(second)
	hero.EntityType, hero.Combo, hero.Hit = ParticipantTypePet, 100, 100000
	for _, p := range []*Participant{foe, second} {
		p.MaxHP, p.CurrentHP = 1<<40, 1<<40
	}
	sk := &skill.SkillTemplate{ID: 3680, Name: "Never apart", SkillType: skill.SkillTypeMagic, Multiplier: 0.6, LongChain: true}
	targets := []*Participant{foe, second}
	actions := []*BattleAction{}
	for _, target := range targets {
		actions = append(actions, tp.buildDamageActions(hero, target, sk, ActionTypeSkill, sk.ID, 0, false, false, false)...)
	}
	actions = append(actions, tp.chainVolleys(hero, func() []*Participant { return targets }, sk, sk.ID, actions)...)

	casts := 0
	for _, round := range BuildPlaybackRounds(actions) {
		source := round[0]["sSObj"].(map[string]interface{})
		if round[0]["bid"] != 7 {
			continue
		}
		if source["skill"] != "Never apart" {
			t.Fatalf("cast %d has no name: %#v", casts, source)
		}
		if chain, told := source["chain"]; told != (casts > 0) || (told && chain != casts) {
			t.Fatalf("cast %d says chain %v", casts, chain)
		}
		casts++
	}
	if casts != 11 {
		t.Fatalf("%d casts, want 11", casts)
	}
}

func TestChainBlowsTellTheirNumberAndLongOrGrowingChainsTheirName(t *testing.T) {
	for _, kind := range []struct {
		long, named bool
		growth      float64
	}{{}, {long: true, named: true}, {growth: 0.4, named: true}} {
		tp, hero, foe := effectBattle(t)
		hero.EntityType, hero.Combo, hero.Hit = ParticipantTypePet, 100, 100000
		foe.MaxHP, foe.CurrentHP = 1<<40, 1<<40
		sk := &skill.SkillTemplate{ID: 5361, Name: "Heartbeat", SkillType: skill.SkillTypeMagic, Multiplier: 0.6, LongChain: kind.long, ChainGrowth: kind.growth}
		number := 0
		blows, _ := tp.chainBlows(hero, foe, sk, chainRuleOf(hero, sk, ActionTypeSkill, nil), ActionTypeSkill, sk.ID, 0, false)
		for _, action := range blows {
			if action.ActionType != ActionTypeSkill {
				continue
			}
			number++
			if action.ChainBlow != number || (action.SkillName != "") != kind.named {
				t.Fatalf("%+v: blow %d has number %d and name %q", kind, number, action.ChainBlow, action.SkillName)
			}
		}
	}
}
