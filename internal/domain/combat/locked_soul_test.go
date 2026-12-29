// The locked soul, the self recovery of pets and what a piercing blow passes.
package combat

import (
	"testing"

	"mcgame-server/internal/domain/skill"
	"mcgame-server/internal/domain/stats"
)

func TestLockedSoulStaysThroughDeathAndStopsRising(t *testing.T) {
	info := strikeInfo(SkillRule{HealHP: 30, Revive: true}, nil)
	info.Support, info.CombatTarget = true, TargetTeam
	tp, caster, enemy := skillBattle(info)
	friend := effectFighter("c", SidePlayer, 11)
	tp.battle.AddParticipant(friend)
	tp.holdBuff(enemy, friend, &BuffRule{ID: 2150, Rounds: 2, Lasting: true, NoRising: true})
	tp.holdBuff(enemy, friend, &BuffRule{ID: 6, Rounds: 2})
	tp.cleanse(friend, 100, nil)
	if len(friend.timedBuffs) != 1 || friend.timedBuffs[0].rule.ID != 2150 {
		t.Fatalf("only the lock should stay: %+v", friend.timedBuffs)
	}
	friend.CurrentHP, friend.IsAlive = 0, false
	tp.dropTimedBuffs(friend)
	cast(tp, caster, "c")
	if friend.IsAlive {
		t.Fatal("a locked soul was raised")
	}
	tp.battle.CurrentRound += 2
	tp.dropTimedBuffs(friend)
	cast(tp, caster, "c")
	if !friend.IsAlive {
		t.Fatal("the lock is over, the friend should rise")
	}
}

func TestSelfRecoverHelpsTheLowerPool(t *testing.T) {
	tp, pet, _ := skillBattle(nil)
	pet.RoundBuffs = []RoundBuff{{Cycle: 1, Rounds: 1, Effect: EffectSelfRecover, Percent: 10, Chance: 100}}
	pet.applyRoundBuffs(tp.battle.CurrentRound)
	pet.CurrentHP, pet.CurrentMP = testHP/2, 900
	tp.selfRecover(pet)
	if gained := pet.CurrentHP - testHP/2; gained < testHP/8 || gained > testHP*15/100 || pet.CurrentMP != 900 {
		t.Fatalf("HP gained %d, MP %d", gained, pet.CurrentMP)
	}
	pet.CurrentHP, pet.CurrentMP = testHP, 100
	tp.selfRecover(pet)
	if pet.CurrentHP != testHP || pet.CurrentMP != 200 {
		t.Fatalf("HP %d, MP %d, want the least share of 100", pet.CurrentHP, pet.CurrentMP)
	}
	pet.CurrentMP = pet.MaxMP
	if actions := tp.selfRecover(pet); len(actions) != 0 {
		t.Error("a full pet has nothing to recover")
	}
}

func TestPiercingPassesThePlainCutOnly(t *testing.T) {
	blow := &skill.SkillTemplate{ID: 1, SkillType: skill.SkillTypePhysical, Range: 2, Multiplier: 1}
	hit := func(pierce, cut, final float64) int {
		attacker, defender := effectFighter("a", SidePlayer, 10), effectFighter("b", SideEnemy, 0)
		attacker.Attack, defender.Defense, attacker.Defy = 100000, 0, pierce
		defender.RoundBuffs = nil
		view := *defender
		view.raise(defender, BuffProp{Prop: stats.PropPhysDmgCut}, cut)
		view.raise(defender, BuffProp{Prop: stats.PropFinalPhysDmgDown}, final)
		total := 0
		for range 400 {
			total += CalculateDamageWithPosition(attacker, &view, blow, 1000).Damage
		}
		return total / 400
	}
	near := func(got, want int) bool { return got > want*9/10 && got < want*11/10 }
	open, cut := hit(100, 0, 0), hit(100, 50, 0)
	if !near(cut, open) {
		t.Errorf("a piercing blow gave %d through a cut of 50%%, want %d", cut, open)
	}
	if final := hit(100, 0, 50); !near(final, open/2) {
		t.Errorf("a piercing blow gave %d through a final cut of 50%%, want half of %d", final, open)
	}
	if blocked := hit(0, 50, 0); !near(blocked, open/2) {
		t.Errorf("a plain blow gave %d, want half of %d", blocked, open)
	}
}

func TestPiercingLeavesImmuneStatesAsTheyWere(t *testing.T) {
	tp, attacker, defender := skillBattle(nil)
	attacker.Attack, attacker.Defy, defender.Defense = 100000, 100, 0
	tp.holdBuff(defender, defender, &BuffRule{ID: 70040, Good: true, Rounds: 2, Props: []BuffProp{{Prop: stats.PropPhysDmgCut, Size: 100}}})
	blow := &skill.SkillTemplate{ID: 1, SkillType: skill.SkillTypePhysical, Range: 2, Multiplier: 1}
	for range 50 {
		if result := CalculateDamageWithPosition(attacker, defender.timedView(), blow, 1000); result.Damage > 100000/3 {
			t.Fatalf("an immune target lost %d, the state should still cut 75%%", result.Damage)
		}
	}
}
