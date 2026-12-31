package combat

import (
	"testing"

	"mcgame-server/internal/domain/skill"
	"mcgame-server/internal/domain/stats"
)

const (
	lockSkill = 4877
	healSkill = 1903
	blowSkill = 50
)

func boundBattle(rate float64) (tp *TurnProcessor, knight, friend, foe, other *Participant) {
	lock := &BuffRule{ID: 1628, Icon: true, Status: StatusBound, Rate: rate, Rounds: 4}
	infos := map[int]*SkillInfo{
		lockSkill: {Template: &skill.SkillTemplate{ID: lockSkill}, CombatTarget: TargetAnyone, AreaSize: 1, Support: true, Buff: lock},
		healSkill: {Template: &skill.SkillTemplate{ID: healSkill}, CombatTarget: TargetTeam, AreaSize: 1, Support: true, Rule: &SkillRule{HealHP: 10}},
		blowSkill: {Template: &skill.SkillTemplate{ID: blowSkill, SkillType: skill.SkillTypeMagic, Multiplier: 1}, CombatTarget: TargetEnemy, AreaType: AreaRandom, AreaSize: 3},
		1001:      {Template: &skill.SkillTemplate{ID: 1001, SkillType: skill.SkillTypePhysical, Multiplier: 1}, CombatTarget: TargetEnemy, AreaSize: 1},
	}
	battle := NewBattle(BattleTypePVE, 1)
	knight = fighter("knight", 1, ParticipantTypeCharacter, SidePlayer, 10)
	friend = fighter("friend", 2, ParticipantTypeCharacter, SidePlayer, 11)
	foe = fighter("foe", 3, ParticipantTypeCreature, SideEnemy, 0)
	other = fighter("other", 4, ParticipantTypeCreature, SideEnemy, 1)
	for _, p := range []*Participant{knight, friend, foe, other} {
		p.Attack, p.MagicAttack, p.Hit = 100, 100, 1000
		battle.AddParticipant(p)
	}
	battle.CurrentRound = 1
	return NewTurnProcessor(battle, &fakeSkillGetter{infos: infos}), knight, friend, foe, other
}

func order(tp *TurnProcessor, actor *Participant, skillID int, target string) []*BattleAction {
	return tp.executeCommand(actor, &BattleCommand{ActorID: actor.ID, TargetID: target, ActionType: ClientActionSkill, SkillID: skillID})
}

func TestTheLockStripsItsTargetEvenWhenItMisses(t *testing.T) {
	tp, knight, _, foe, _ := boundBattle(0)
	tp.holdBuff(foe, foe, &BuffRule{ID: 7, Good: true, Rounds: 5, Props: []BuffProp{{Prop: stats.PropPhysDef, Size: 50}}})
	tp.holdBuff(knight, foe, &BuffRule{ID: 8, Rounds: 5, DotFlat: 10})
	tp.holdBuff(knight, foe, &BuffRule{ID: 2150, Rounds: 5, Lasting: true})
	order(tp, knight, lockSkill, "foe")
	if len(foe.timedBuffs) != 1 || foe.timedBuffs[0].rule.ID != 2150 || len(tp.statusManager.GetEffects(foe.ID)) != 0 {
		t.Fatalf("only the locked soul should stay: %+v", foe.timedBuffs)
	}
}

func TestTheBoundOneIsOutOfReach(t *testing.T) {
	tp, knight, friend, foe, other := boundBattle(100)
	order(tp, knight, lockSkill, "foe")
	if !foe.isBound() || tp.statusManager.CanAct(foe.ID) {
		t.Fatal("the foe should be bound")
	}
	if actions := tp.executeCommand(friend, &BattleCommand{ActorID: "friend", TargetID: "foe", ActionType: ClientActionAttack}); !actions[0].IsMiss {
		t.Error("a plain blow reached the bound one")
	}
	order(tp, friend, blowSkill, "foe")
	if other.CurrentHP != 1000 {
		t.Error("a skill aimed at the bound one should do nothing")
	}
	order(tp, friend, blowSkill, "other")
	if other.CurrentHP == 1000 || foe.CurrentHP != 1000 {
		t.Errorf("a skill aimed at another: other %d, bound %d", other.CurrentHP, foe.CurrentHP)
	}
	if tp.hurtAction(foe, 100) != nil || foe.CurrentHP != 1000 {
		t.Error("damage each round hurt the bound one")
	}
	if tp.cleanse(foe, 9, nil); !foe.isBound() || tp.statusManager.CanAct(foe.ID) {
		t.Error("cleansing took the lock away")
	}
	for range 50 {
		if SelectReachableTarget(tp.battle, friend, SideEnemy) != other {
			t.Fatal("a pet should look for another foe")
		}
	}
}

func TestABoundFriendIsHealed(t *testing.T) {
	tp, knight, friend, _, _ := boundBattle(100)
	friend.CurrentHP = 500
	order(tp, knight, lockSkill, "friend")
	order(tp, knight, healSkill, "friend")
	if !friend.isBound() || friend.CurrentHP != 600 {
		t.Fatalf("bound %v, HP %d, want 600", friend.isBound(), friend.CurrentHP)
	}
}

func TestTheLockEndsAfterItsRounds(t *testing.T) {
	tp, knight, _, foe, _ := boundBattle(100)
	order(tp, knight, lockSkill, "foe")
	missed := 0
	for ; missed < 10 && !tp.beginTurn(foe).CanAct; missed++ {
		tp.statusManager.endTurn(foe.ID)
		tp.battle.CurrentRound++
		tp.dropTimedBuffs(foe)
	}
	if missed != 4 || foe.isBound() {
		t.Fatalf("turns lost %d, still bound %v", missed, foe.isBound())
	}
}

func TestABossIsBoundHalfAsOften(t *testing.T) {
	bound := 0
	for range 2000 {
		tp, knight, _, foe, _ := boundBattle(100)
		foe.BossFlag = 1
		if order(tp, knight, lockSkill, "foe"); foe.isBound() {
			bound++
		}
	}
	if bound < 850 || bound > 1150 {
		t.Fatalf("bound %d of 2000", bound)
	}
}

func TestABoundGuardStillGuardsUntilStunned(t *testing.T) {
	tp, knight, friend, foe, _ := boundBattle(100)
	tp.holdBuff(knight, knight, &BuffRule{ID: 9, Good: true, Guard: true, Rounds: 3})
	knight.timedBuffs[0].ward = friend.ID
	order(tp, friend, lockSkill, "knight")
	if !knight.isBound() || tp.guardOf(friend) != knight {
		t.Fatal("the bound guard should still guard")
	}
	tp.executeCommand(foe, &BattleCommand{ActorID: "foe", TargetID: "friend", ActionType: ClientActionAttack})
	if knight.CurrentHP != 1000 || friend.CurrentHP != 1000 {
		t.Fatalf("guard %d, friend %d", knight.CurrentHP, friend.CurrentHP)
	}
	tp.rollBuff(foe, knight, &BuffRule{ID: 10, Status: StatusDizzy, Rate: 100, Rounds: 1})
	if knight.isBound() || !tp.statusManager.HasEffect(knight.ID, StatusDizzy) {
		t.Fatal("the stun should take the place of the lock")
	}
}

func TestSkinTakesDamageThenControlNeverStats(t *testing.T) {
	tp, knight, _, foe, _ := boundBattle(100)
	tp.holdBuff(foe, knight, &BuffRule{ID: 1, Rounds: 5, Props: []BuffProp{{Prop: stats.PropPhysDef, Size: -50}}})
	tp.holdBuff(foe, knight, &BuffRule{ID: 2, Rounds: 5, Status: StatusSleep})
	tp.holdBuff(foe, knight, &BuffRule{ID: 3, Rounds: 5, DotFlat: 10})
	for _, want := range []int{2, 1, 1} {
		tp.cleanseSkin(knight, 1)
		if len(knight.timedBuffs) != want || !knight.holds(&BuffRule{ID: 1}) {
			t.Fatalf("states left %+v, want %d with the lowered stat", knight.timedBuffs, want)
		}
	}
}

func TestTheCostInHealthIsTold(t *testing.T) {
	tp, _, _, foe, _ := boundBattle(100)
	info := tp.getSkillInfo(blowSkill)
	info.Rule = &SkillRule{CostHP: 30, MaxRate: 1, MinRate: 1}
	actions := tp.castSkill(foe, &BattleCommand{ActorID: "foe", TargetID: "knight", SkillID: blowSkill})
	if foe.CurrentHP != 700 || actions[0].SourceState[stateUseHP] != 700 {
		t.Fatalf("HP %d, told %v", foe.CurrentHP, actions[0].SourceState)
	}
}

func TestABlowOfHealthIsMetByTheDefence(t *testing.T) {
	mean := func(defence, attack int) int {
		tp, knight, _, foe, _ := boundBattle(100)
		tp.getSkillInfo(1001).Rule = &SkillRule{LifeBlow: 30, MinRate: 1, MaxRate: 1}
		foe.Attack, foe.Level, foe.MaxHP, foe.lifeBeforePay, foe.Critical = attack, 90, 200000, 100000, 0
		knight.Defense, knight.Level = defence, foe.Level
		total := 0
		for range 2000 {
			total += tp.strike(foe, knight, tp.getSkillInfo(1001).Template, 1).Damage
		}
		return total / 2000
	}
	near := func(got, want int) bool { return got > want*97/100 && got < want*103/100 }
	if open := mean(0, 16000); !near(open, 30000) {
		t.Errorf("without defence %d, want 30000", open)
	}
	if weak := mean(0, 10); !near(weak, 30000) {
		t.Errorf("the attack should not matter: %d", weak)
	}
	if met := mean(16000, 16000); !near(met, 24000) {
		t.Errorf("against defence %d, want 24000", met)
	}
}

func TestAShareOfTheOwnHealthIsMetByTheDefence(t *testing.T) {
	mean := func(defence, targetLife, bossFlag int) int {
		tp, knight, _, foe, _ := boundBattle(100)
		tp.getSkillInfo(1001).Rule = &SkillRule{OwnLifeBlow: 15, MinRate: 0.25, MaxRate: 0.25}
		foe.Attack, foe.Level, foe.MaxHP, foe.CurrentHP, foe.Critical = 16000, 90, 200000, 1000, 0
		knight.Defense, knight.Level, knight.MaxHP, knight.CurrentHP = defence, foe.Level, targetLife, targetLife
		knight.BossFlag = bossFlag
		total := 0
		for range 2000 {
			total += tp.strike(foe, knight, tp.getSkillInfo(1001).Template, 1).Damage
		}
		return total / 2000
	}
	near := func(got, want int) bool { return got > want*97/100 && got < want*103/100 }
	for _, targetLife := range []int{100000, 9000000} {
		if open := mean(0, targetLife, 0); !near(open, 34000) {
			t.Errorf("target of %d HP without defence: %d, want 34000", targetLife, open)
		}
	}
	if met := mean(16000, 100000, 0); !near(met, 27200) {
		t.Errorf("against defence %d, want 27200", met)
	}
	if boss := mean(0, 9000000, 1); !near(boss, 34000) {
		t.Errorf("against a boss %d, want 34000", boss)
	}
}

func TestTheBombHitsWithWhatItPays(t *testing.T) {
	tp, knight, _, foe, _ := boundBattle(100)
	tp.getSkillInfo(blowSkill).Rule = &SkillRule{CostHP: 30, LifeBlow: 30, MinRate: 1, MaxRate: 1}
	foe.MaxHP, foe.CurrentHP, foe.Critical, foe.Level = 120428, 120428, 0, knight.Level
	knight.Defense = 0
	for blow, want := range []int{36128, 25290, 17703} {
		knight.MaxHP, knight.CurrentHP = 1000000, 1000000
		before := foe.CurrentHP
		tp.castSkill(foe, &BattleCommand{ActorID: "foe", TargetID: "knight", SkillID: blowSkill})
		if paid := before - foe.CurrentHP; paid != want {
			t.Fatalf("blow %d costs %d, want %d", blow+1, paid, want)
		}
		if hurt := knight.MaxHP - knight.CurrentHP; hurt < want*89/100 || hurt > want*111/100 {
			t.Errorf("blow %d deals %d, want about %d", blow+1, hurt, want)
		}
	}
}
