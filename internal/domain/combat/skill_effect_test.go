package combat

import (
	"testing"

	"mcgame-server/internal/domain/skill"
	"mcgame-server/internal/domain/stats"
)

const testHP = 100000

func effectFighter(id string, side Side, position int) *Participant {
	p := NewParticipant(id, id, side, side == SideEnemy)
	p.MaxHP, p.CurrentHP, p.MaxMP, p.CurrentMP = testHP, testHP, 1000, 1000
	p.Attack, p.MagicAttack, p.Defense, p.Position, p.Speed = 100, 100, 100, position, 10
	return p
}

func skillBattle(info *SkillInfo) (*TurnProcessor, *Participant, *Participant) {
	battle := NewBattle(BattleTypePVE, 20)
	caster, target := effectFighter("a", SidePlayer, 10), effectFighter("b", SideEnemy, 0)
	battle.AddParticipant(caster)
	battle.AddParticipant(target)
	battle.Start()
	return NewTurnProcessor(battle, oneSkill{info}), caster, target
}

func cast(tp *TurnProcessor, caster *Participant, targetID string) []*BattleAction {
	return tp.executeSkill(caster, &BattleCommand{ActorID: caster.ID, TargetID: targetID, SkillID: 1})
}

func strikeInfo(rule SkillRule, buff *BuffRule) *SkillInfo {
	return &SkillInfo{Template: &skill.SkillTemplate{ID: 1, SkillType: skill.SkillTypeMagic, Range: 2}, CombatTarget: TargetEnemy, AreaSize: 1, Rule: &rule, Buff: buff}
}

func TestLifeDamageIgnoresDefenceAndIsSmallOnBosses(t *testing.T) {
	tp, caster, target := skillBattle(strikeInfo(SkillRule{TargetMaxHP: 45, SelfStun: 1}, nil))
	target.MagicDefense = 1 << 30
	cast(tp, caster, "b")
	if lost := testHP - target.CurrentHP; lost != 45000 {
		t.Errorf("lost %d, want 45000", lost)
	}
	if tp.statusManager.CanAct("a") {
		t.Error("the caster should be stunned")
	}

	tp, caster, target = skillBattle(strikeInfo(SkillRule{TargetMaxHP: 45, KillChance: 100}, nil))
	target.BossFlag, target.MaxHP, target.CurrentHP = 1, 100*testHP, 100*testHP
	cast(tp, caster, "b")
	if lost := 100*testHP - target.CurrentHP; lost != 45000 {
		t.Errorf("boss lost %d, want 45000", lost)
	}
}

func TestLifeStealAndKillChance(t *testing.T) {
	tp, caster, target := skillBattle(strikeInfo(SkillRule{MinRate: 1, MaxRate: 1, KillChance: 100, LifeSteal: 50}, nil))
	caster.CurrentHP = 1
	cast(tp, caster, "b")
	if target.IsAlive || caster.CurrentHP != 1+testHP/2 {
		t.Errorf("target alive %v, caster HP %d", target.IsAlive, caster.CurrentHP)
	}
}

func TestLoweringBuffLastsForTheTurnsOfItsHolder(t *testing.T) {
	buff := &BuffRule{ID: 7, Icon: true, Rate: 100, Rounds: 2, Props: []BuffProp{{Prop: stats.PropPhysAtk, Size: -50}}}
	tp, caster, target := skillBattle(strikeInfo(SkillRule{MinRate: 1, MaxRate: 1}, buff))
	actions := cast(tp, caster, "b")
	shown := false
	for _, action := range actions {
		shown = shown || action.TargetState[stateBuffAdd] != nil
	}
	if !shown || target.timedView().Attack != 50 || target.Attack != 100 {
		t.Fatalf("shown %v, attack %d of %d", shown, target.timedView().Attack, target.Attack)
	}
	tp.battle.CurrentRound++
	if dropped := tp.dropTimedBuffs(target); len(dropped) != 0 {
		t.Error("the buff ended a round early")
	}
	tp.battle.CurrentRound++
	if dropped := tp.dropTimedBuffs(target); len(dropped) != 1 || target.timedView().Attack != 100 {
		t.Error("the buff should be over")
	}
}

func TestSleepEndsWithAHit(t *testing.T) {
	tp, caster, target := skillBattle(strikeInfo(SkillRule{MinRate: 1, MaxRate: 1}, &BuffRule{ID: 3, Icon: true, Rate: 100, Rounds: 3, Status: StatusSleep}))
	cast(tp, caster, "b")
	if tp.statusManager.CanAct("b") {
		t.Fatal("the target should sleep")
	}
	tp.takeHit(target, 1)
	if !tp.statusManager.CanAct("b") || len(target.timedBuffs) != 0 {
		t.Error("a hit should wake the target")
	}
}

func TestSupportHealsShieldsCleansesAndRevives(t *testing.T) {
	info := strikeInfo(SkillRule{HealHP: 30, Revive: true}, nil)
	info.Support, info.CombatTarget = true, TargetTeam
	tp, caster, _ := skillBattle(info)
	friend := effectFighter("c", SidePlayer, 11)
	friend.CurrentHP, friend.IsAlive = 0, false
	tp.battle.AddParticipant(friend)
	cast(tp, caster, "c")
	if !friend.IsAlive || friend.CurrentHP != 30000 {
		t.Fatalf("revived %v with %d", friend.IsAlive, friend.CurrentHP)
	}
	cast(tp, caster, "c")
	if friend.CurrentHP != 60000 {
		t.Errorf("healed to %d, want 60000", friend.CurrentHP)
	}

	tp.holdBuff(caster, friend, &BuffRule{ID: 5, Good: true, Rounds: 3, ShieldMP: 10, ShieldHits: 3, ShieldMagic: true})
	for range 3 {
		if left := tp.absorb(friend, 150, true); left != 50 {
			t.Errorf("the shield let %d through, want 50", left)
		}
	}
	if left := tp.absorb(friend, 150, true); left != 150 {
		t.Errorf("the fourth hit was cut to %d", left)
	}

	tp.holdBuff(caster, friend, &BuffRule{ID: 6, Rounds: 3, DotMaxHP: 10})
	if !tp.statusManager.HasEffect("c", StatusPoison) {
		t.Fatal("no poison")
	}
	tp.cleanse(friend, 1, nil)
	if tp.statusManager.HasEffect("c", StatusPoison) || len(friend.timedBuffs) != 1 {
		t.Error("the poison should be gone and the shield stay")
	}
}

func TestDeathIsRefusedOnce(t *testing.T) {
	tp, caster, target := skillBattle(strikeInfo(SkillRule{TargetMaxHP: 100}, nil))
	target.EffStats.Set(stats.PropDeathImmune, 1000)
	actions := cast(tp, caster, "b")
	if !target.IsAlive || actions[0].TargetState[stateReborn] != testHP {
		t.Fatalf("alive %v, state %v", target.IsAlive, actions[0].TargetState)
	}
	cast(tp, caster, "b")
	if target.IsAlive {
		t.Error("the second fatal blow should kill")
	}
}

func TestPenetrationReadsDefyAndFinalCutReadsPra(t *testing.T) {
	sk := &skill.SkillTemplate{SkillType: skill.SkillTypePhysical, Multiplier: 100}
	damage := func(change func(a, d *Participant)) float64 {
		a, d := effectFighter("a", SidePlayer, 10), effectFighter("b", SideEnemy, 0)
		change(a, d)
		total := 0
		for range 400 {
			total += CalculateDamage(a, d, sk).Damage
		}
		return float64(total) / 400
	}
	plain := damage(func(a, d *Participant) {})
	if through := damage(func(a, d *Participant) { a.Defy = 100 }) / plain; through < 1.2 {
		t.Errorf("defy raised the damage by %.2f, want about 1.33", through)
	}
	if cut := damage(func(a, d *Participant) { d.PraDef = 50 }) / plain; cut > 0.55 || cut < 0.45 {
		t.Errorf("the final cut left %.2f, want 0.5", cut)
	}
}

func TestGuardShieldStopsThreeHitsEachRound(t *testing.T) {
	tp, caster, _ := skillBattle(strikeInfo(SkillRule{}, nil))
	caster.activeEffects = []RoundBuff{{Effect: EffectShieldHits, Percent: 10, Chance: 100}}
	tp.startRoundPassives(caster)
	for hit, want := range []int{50, 50, 50, 150} {
		if left := tp.absorb(caster, 150, hit%2 == 0); left != want {
			t.Errorf("hit %d let %d through, want %d", hit+1, left, want)
		}
	}
}

func TestGapSkillNeedsADefendingOrWeakenedTarget(t *testing.T) {
	cases := map[string]struct {
		open func(*TurnProcessor, *Participant)
		hits bool
	}{
		"nothing": {func(*TurnProcessor, *Participant) {}, false},
		"good state": {func(_ *TurnProcessor, p *Participant) {
			p.timedBuffs = []timedBuff{{rule: &BuffRule{Good: true}, until: 9}}
		}, false},
		"bad state":  {func(_ *TurnProcessor, p *Participant) { p.timedBuffs = []timedBuff{{rule: &BuffRule{}, until: 9}} }, true},
		"on defence": {func(tp *TurnProcessor, p *Participant) { tp.defendingIDs = map[string]bool{p.ID: true} }, true},
		"cannot move": {func(tp *TurnProcessor, p *Participant) {
			tp.statusManager.AddEffect(p.ID, NewStatusEffect(StatusDizzy, 2, 0, "a"))
		}, true},
	}
	for name, tc := range cases {
		tp, caster, target := skillBattle(strikeInfo(SkillRule{MinRate: 3.81, MaxRate: 3.81, NeedsGap: true}, nil))
		tc.open(tp, target)
		for range 20 {
			cast(tp, caster, "b")
		}
		if hit := target.CurrentHP < testHP; hit != tc.hits {
			t.Errorf("%s: hit %v, want %v", name, hit, tc.hits)
		}
	}
}

func TestStateByQualityGrowsWithItsSquare(t *testing.T) {
	buff := &BuffRule{ID: 5, Rate: 100, Rounds: 5, Good: true, ByQuality: true, Props: []BuffProp{
		{Prop: stats.PropSpeed, Size: 200, Flat: true}, {Prop: stats.PropCritRate, Size: 2}, {Prop: stats.PropPhysDmgCut, Size: 2.5},
	}}
	tp, caster, _ := skillBattle(strikeInfo(SkillRule{}, buff))
	caster.Quality = 3
	tp.holdBuff(caster, caster, buff)
	view := caster.timedView()
	if view.Speed != 1810 || view.Critical != 18 || view.ReduceHurt1 != 22 {
		t.Errorf("speed %d, critical %d, cut %d", view.Speed, view.Critical, view.ReduceHurt1)
	}
}
