// A chained skill of three rays takes others for the places of the fallen, and stops when nobody is left.
package combat

import (
	"slices"
	"testing"

	"mcgame-server/internal/domain/skill"
)

func rowBattle(t *testing.T, places ...int) (*TurnProcessor, *Participant, map[int]*Participant) {
	t.Helper()
	battle := NewBattle(BattleTypePVE, 1)
	hero := NewParticipant("1", "pet", SidePlayer, false)
	hero.EntityType, hero.Combo, hero.Hit, hero.Position = ParticipantTypePet, 100, 100000, 15
	hero.MaxHP, hero.CurrentHP, hero.MagicAttack = 1000, 1000, 100
	battle.AddParticipant(hero)
	hero.Position = 15
	foes := map[int]*Participant{}
	for _, place := range places {
		foe := NewParticipant(string(rune('a'+place)), "foe", SideEnemy, true)
		foe.MaxHP, foe.CurrentHP = 1<<40, 1<<40
		battle.AddParticipant(foe)
		foe.Position = place
		foes[place] = foe
	}
	battle.CurrentRound = 1
	return NewTurnProcessor(battle, nil), hero, foes
}

func placesOf(targets []*Participant) []int {
	places := []int{}
	for _, target := range targets {
		places = append(places, target.Position)
	}
	slices.Sort(places)
	return places
}

func TestChainFillsThePlacesOfTheFallen(t *testing.T) {
	tp, hero, foes := rowBattle(t, 0, 1, 2, 3, 4, 7)
	info := &SkillInfo{CombatTarget: TargetEnemy, AreaType: AreaHorizontal, AreaSize: 3}
	first := NewTargetResolver(tp.battle).ResolveTargets(hero, foes[2].ID, info.CombatTarget, info.AreaType, info.AreaSize)
	if len(first) != 3 {
		t.Fatalf("first cast reaches %v", placesOf(first))
	}
	next := tp.chainTargets(hero, foes[2].ID, first, info)
	if got := placesOf(next()); !slices.Equal(got, placesOf(first)) {
		t.Fatalf("while all stand: %v, want %v", got, placesOf(first))
	}

	first[0].IsAlive, first[1].IsAlive = false, false
	second := next()
	if len(second) != 3 || !slices.Contains(second, first[2]) {
		t.Fatalf("after two fell: %v, want three with the survivor", placesOf(second))
	}
	for _, target := range second {
		target.IsAlive = false
	}
	if got := placesOf(next()); !slices.Equal(got, []int{7}) {
		t.Fatalf("after the row fell: %v, want the other row", got)
	}
	foes[7].IsAlive = false
	if got := next(); len(got) != 0 {
		t.Fatalf("nobody stands, but %v", placesOf(got))
	}
}

func TestLongAreaChainGoesOnWithOthersWhenTheOnlyTargetFalls(t *testing.T) {
	tp, hero, foes := rowBattle(t, 2, 7)
	foes[2].MaxHP, foes[2].CurrentHP = 1, 1
	sk := &skill.SkillTemplate{ID: 3680, SkillType: skill.SkillTypeMagic, Multiplier: 0.6, LongChain: true}
	tp.skillGetter = oneSkill{&SkillInfo{Template: sk, CombatTarget: TargetEnemy, AreaType: AreaHorizontal, AreaSize: 3}}
	actions := tp.executeSkill(hero, &BattleCommand{SkillID: 3680, TargetID: foes[2].ID})
	if foes[2].IsAlive {
		t.Fatal("the first target must fall")
	}
	if got := blowsOnto(actions, hero.ID, foes[7].ID); got != 10 {
		t.Fatalf("%d further blows on the other, want 10", got)
	}
}

func blowsOnto(actions []*BattleAction, from, to string) int {
	count := 0
	for _, action := range actions {
		if action.ActorID == from && action.TargetID == to && action.ActionType == ActionTypeSkill {
			count++
		}
	}
	return count
}

func TestChainOnOneTargetGoesOnWithTheNearestWhenItFalls(t *testing.T) {
	plain := &skill.SkillTemplate{ID: 1001, SkillType: skill.SkillTypePhysical, Multiplier: 1, Range: 1}
	for kind, want := range map[ParticipantType]int{ParticipantTypeCharacter: 10, ParticipantTypePet: 10, ParticipantTypeCreature: 0} {
		tp, hero, foes := rowBattle(t, 2, 0, 3)
		hero.EntityType, hero.Attack = kind, 100
		foes[2].MaxHP, foes[2].CurrentHP = 1, 1
		actions := tp.buildDamageActions(hero, foes[2], plain, ActionTypeAttack, 1001, 0, true, true, false)
		if got := blowsOf(actions, hero.ID, 1001); got != want+1 {
			t.Errorf("%v: %d blows, want %d", kind, got, want+1)
		}
		onto, walks := 0, 0
		for _, action := range actions {
			if action.TargetID == foes[0].ID && action.ActionType == ActionTypeAttack {
				onto++
			}
			if action.TargetID == foes[0].ID && action.ActionType == ActionTypeMoveToTarget {
				walks++
			}
		}
		if onto != want || (walks == 1) != (want > 0) {
			t.Errorf("%v: %d blows and %d walks to the nearest, want %d blows", kind, onto, walks, want)
		}
	}
}

func TestChainOfACounterGoesOnWithTheOthers(t *testing.T) {
	tp, hero, foes := rowBattle(t, 7, 6)
	hero.Counter, hero.Attack = 100, 100
	foes[7].MaxHP, foes[7].CurrentHP = 1, 1
	actions := tp.buildCounterActions(hero, foes[7])
	onto := 0
	for _, action := range actions {
		if action.TargetID == foes[6].ID && action.ActionType == ActionTypeAttack {
			onto++
		}
	}
	if onto != 10 {
		t.Fatalf("%d blows on the other, want 10", onto)
	}
	if last := actions[len(actions)-1]; last.ActionType != ActionTypeTurnBack {
		t.Fatal("the fighter does not walk back at the end")
	}
}

func TestChainStopsWhereTheSkillMayNotGo(t *testing.T) {
	tp, hero, foes := rowBattle(t, 2, 0)
	sk := &skill.SkillTemplate{ID: 9, SkillType: skill.SkillTypeMagic, Multiplier: 1}
	tp.skillGetter = oneSkill{&SkillInfo{Template: sk, CombatTarget: TargetEnemyPlayer}}
	foes[2].IsAlive = false
	if got := tp.nextInChain(hero, foes[2], sk, ActionTypeSkill, 9); got != nil {
		t.Fatalf("a skill against players goes on to %s at %d", got.Name, got.Position)
	}
	tp.skillGetter = oneSkill{&SkillInfo{Template: sk, CombatTarget: TargetEnemy}}
	if got := tp.nextInChain(hero, foes[2], sk, ActionTypeSkill, 9); got != foes[0] {
		t.Fatal("a skill against anybody must go on to the other")
	}
	foes[2].Side = hero.Side
	if got := tp.nextInChain(hero, foes[2], sk, ActionTypeSkill, 9); got != nil {
		t.Fatal("a chain must not go on to more friends")
	}
}
