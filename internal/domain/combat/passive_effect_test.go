// Open-sourced by BaoLT

package combat

import (
	"testing"

	"mcgame-server/internal/domain/skill"
)

type oneSkill struct{ info *SkillInfo }

func (o oneSkill) GetSkillInfo(int) *SkillInfo   { return o.info }
func (o oneSkill) GetCreatureSkillIDs(int) []int { return nil }

func TestGuardShieldsTheWeakestAllyForOneRound(t *testing.T) {
	tp, hero, _ := effectBattle(t, RoundBuff{Cycle: 1 << 30, Rounds: 1, Effect: EffectGuardWeakest, Percent: 20, Chance: 100})
	hero.MaxMP = 1000
	ally := NewParticipant("3", "ally", SidePlayer, false)
	ally.MaxHP, ally.CurrentHP = 1000, 100
	tp.battle.AddParticipant(ally)
	tp.startRoundBuffs()
	if left := tp.absorb(ally, 250, true); left != 50 {
		t.Fatalf("magic damage left = %d, want 50", left)
	}
	if left := tp.absorb(hero, 250, false); left != 250 {
		t.Fatal("only the weakest ally is guarded")
	}
	tp.battle.CurrentRound = 2
	if left := tp.absorb(ally, 100, false); left != 100 {
		t.Fatal("the guard ends with the first round")
	}
}

func TestSoulShieldTakesOnlyItsKindAndDoesNotStack(t *testing.T) {
	tp, hero, _ := effectBattle(t, always(EffectShieldPhysical, 7))
	hero.MaxMP = 1000
	hero.applyRoundBuffs(1)
	tp.shieldBeforeActing(hero)
	tp.shieldBeforeActing(hero)
	if tp.absorb(hero, 100, true) != 100 || tp.absorb(hero, 100, false) != 30 || tp.absorb(hero, 100, false) != 100 {
		t.Fatalf("shield = %+v", hero.shield)
	}
}

func TestCleanseRemovesTheGivenNumberOfDebuffs(t *testing.T) {
	tp, hero, _ := effectBattle(t, always(EffectCleanseBody, 1))
	for _, status := range []StatusEffectType{StatusPoison, StatusSilence, StatusSleep} {
		tp.statusManager.AddEffect(hero.ID, NewStatusEffect(status, 3, 1, "2"))
	}
	tp.startRoundBuffs()
	if left := len(tp.statusManager.GetEffects(hero.ID)); left != 2 || !tp.statusManager.HasEffect(hero.ID, StatusSleep) {
		t.Fatalf("left = %d", left)
	}
}

func TestHealingReceivedAndAttackPerLostPercent(t *testing.T) {
	tp, hero, _ := effectBattle(t, always(EffectHealReceived, 15), always(EffectLostHPPhysical, 1))
	hero.applyRoundBuffs(1)
	view := tp.attackerView(hero)
	if view.Attack != 320 || view.MagicAttack != 50 {
		t.Fatalf("attack %d magic %d, want 320 and 50", view.Attack, view.MagicAttack)
	}
	if tp.healAction(hero, 100); hero.CurrentHP != 515 {
		t.Fatalf("hp = %d, want 515", hero.CurrentHP)
	}
}

func TestKillHealsOnlyAfterTheNamedSkill(t *testing.T) {
	buff := always(EffectHealOnKill, 45)
	buff.TriggerSkillID = 7
	tp, hero, foe := effectBattle(t, buff)
	hero.applyRoundBuffs(1)
	foe.TakeDamage(foe.CurrentHP)
	killing := strike(hero, foe, 5000)
	tp.afterAttack(hero, killing)
	if hero.CurrentHP != 400 {
		t.Fatal("a plain attack must not heal")
	}
	killing[0].ActionType, killing[0].SkillID = ActionTypeSkill, 7
	tp.afterAttack(hero, killing)
	if hero.CurrentHP != 850 {
		t.Fatalf("hp = %d, want 850", hero.CurrentHP)
	}
}

func TestStrikeBackUsesTheSkillOnceAndCostsNoMana(t *testing.T) {
	tp, hero, foe := effectBattle(t)
	tp.skillGetter = oneSkill{&SkillInfo{Template: &skill.SkillTemplate{SkillType: skill.SkillTypeMagic, Multiplier: 2.2, MPCost: 50}}}
	buff := always(EffectStrikeBack, 1)
	buff.SkillID = 6365
	foe.RoundBuffs, hero.RoundBuffs = []RoundBuff{buff}, []RoundBuff{buff}
	hero.applyRoundBuffs(1)
	foe.applyRoundBuffs(1)
	used := 0
	for _, action := range tp.afterAttack(hero, strike(hero, foe, 10)) {
		if action.ActionType == ActionTypeSkill && action.SkillID == 6365 {
			used++
		}
	}
	if used != 1 || foe.CurrentMP != 100 {
		t.Fatalf("used = %d, mana = %d", used, foe.CurrentMP)
	}
}

func TestImmunityStopsOneKindOfDamage(t *testing.T) {
	tp, hero, _ := effectBattle(t, always(EffectImmunePhysical, 100))
	hero.applyRoundBuffs(1)
	if tp.absorb(hero, 100, false) != 0 || tp.absorb(hero, 100, true) != 100 {
		t.Fatal("only physical damage must be stopped")
	}
}
