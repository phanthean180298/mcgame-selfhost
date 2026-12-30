// Rules with odds, limits and sizes that follow HP or MP.
package combat

import "testing"

func TestTakenManaLeavesItsRest(t *testing.T) {
	rule := &SkillRule{ManaNow: 29, ManaOwn: 15, ManaLeft: 16}
	caster, target := effectFighter("a", SidePlayer, 10), effectFighter("b", SideEnemy, 0)
	target.drain(caster, rule)
	if target.CurrentMP != 560 {
		t.Errorf("MP %d, want 1000-290-150", target.CurrentMP)
	}
	caster.CurrentMP = 100000
	target.CurrentMP = 1000
	if target.drain(caster, rule); target.CurrentMP != 160 {
		t.Errorf("MP %d, want 160", target.CurrentMP)
	}
}

func TestBlowThatOnlyTakesMana(t *testing.T) {
	tp, caster, target := skillBattle(strikeInfo(SkillRule{ManaNow: 29, ManaOwn: 15, ManaLeft: 16}, nil))
	cast(tp, caster, "b")
	if target.CurrentHP != testHP || target.CurrentMP != 560 {
		t.Errorf("HP %d, MP %d", target.CurrentHP, target.CurrentMP)
	}
}

func TestRateFollowsTheLifeOfTheCaster(t *testing.T) {
	rule := SkillRule{LowLife: [2]LifeRate{{Below: 70, Rate: 2.35}, {Below: 30, Rate: 2.65}}}
	for life, want := range map[float64]float64{100: 2.05, 70: 2.35, 31: 2.35, 30: 2.65} {
		if got := rule.rateAt(life, 2.05); got != want {
			t.Errorf("at %v%%: %v, want %v", life, got, want)
		}
	}
}

func TestOddsOfABlow(t *testing.T) {
	const casts = 400
	missed, small := 0, 0
	for range casts {
		tp, caster, target := skillBattle(strikeInfo(SkillRule{MinRate: 1, MaxRate: 1, HitOdds: 65, MissHealMP: 50}, nil))
		target.CurrentMP = 100
		cast(tp, caster, "b")
		if target.CurrentHP == testHP {
			missed++
			if target.CurrentMP != 600 {
				t.Fatalf("MP %d after a failed blow", target.CurrentMP)
			}
		}
		tp, caster, target = skillBattle(strikeInfo(SkillRule{TargetMaxHP: 25, TargetMaxHPLow: 25, LifeOdds: 44, LifeElse: 5}, nil))
		cast(tp, caster, "b")
		switch testHP - target.CurrentHP {
		case testHP / 20:
			small++
		case testHP / 4:
		default:
			t.Fatalf("lost %d", testHP-target.CurrentHP)
		}
	}
	if missed < casts/4 || missed > casts/2 || small < casts*2/5 || small > casts*7/10 {
		t.Errorf("missed %d, small %d of %d", missed, small, casts)
	}
}

func TestOverkillLeavesLife(t *testing.T) {
	tp, caster, target := skillBattle(strikeInfo(SkillRule{MinRate: 5, MaxRate: 5, OverkillShare: 70}, nil))
	caster.MagicAttack, target.CurrentHP = 100000, 1000
	if cast(tp, caster, "b"); target.CurrentHP != 300 {
		t.Errorf("HP %d, want 300", target.CurrentHP)
	}
}

func TestCleanseOfOneOrTwo(t *testing.T) {
	tp, _, _ := skillBattle(strikeInfo(SkillRule{}, nil))
	seen := map[int]int{}
	for range 1000 {
		seen[tp.cleanseCount(&SkillRule{Cleanse: 1, CleanseOdd: 30, CleanseTwo: 50})]++
	}
	if seen[2] < 400 || seen[1] < 200 || seen[0] < 100 {
		t.Errorf("counts %v", seen)
	}
}

func TestStatesWithLimits(t *testing.T) {
	tp, caster, target := skillBattle(strikeInfo(SkillRule{MinRate: 1, MaxRate: 1}, nil))
	shield := &BuffRule{ID: 1, Rounds: 4, MaxHits: 2}
	shield.Add(EffectAbsorbPhysical, 100)
	tp.holdBuff(caster, target, shield)
	for hit, want := range []int{0, 0, 100} {
		if got := target.drinkHit(100, false); got != want {
			t.Errorf("blow %d: %d comes through, want %d", hit+1, got, want)
		}
	}
	if tp.dropTimedBuffs(target); len(target.timedBuffs) != 0 {
		t.Error("the spent shield stays")
	}
	if got := (&BuffRule{DotOfHit: 16}).after(1000).DotFlat; got != 160 {
		t.Errorf("each round %d, want 160", got)
	}
	target.BossFlag = 1
	if tp.rollBuff(caster, target, &BuffRule{ID: 2, Rate: 100, Rounds: 2, NoBoss: true, Status: StatusSilence}); target.holds(&BuffRule{ID: 2}) {
		t.Error("a boss caught a state that does not work on bosses")
	}
}

func TestPetPaysForItsOwnRage(t *testing.T) {
	info := strikeInfo(SkillRule{TargetCostHP: 30}, &BuffRule{ID: 3, Rate: 100, Rounds: 3, Good: true})
	info.Support, info.CombatTarget = true, TargetTeam
	tp, f := guardFight(info)
	f["pet"].CurrentHP = testHP / 2
	tp.executeSkill(f["owner"], &BattleCommand{TargetID: "1_pet", SkillID: 1})
	if f["pet"].CurrentHP != testHP/2*7/10 || f["owner"].CurrentHP != testHP {
		t.Errorf("pet %d, owner %d", f["pet"].CurrentHP, f["owner"].CurrentHP)
	}
}
