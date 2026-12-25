// SP: paid by players, refused when short, gained by rounds and blows, gone with death.
package combat

import "testing"

func spiritBattle(cost int) (*TurnProcessor, *Participant, *Participant) {
	info := strikeInfo(SkillRule{MinRate: 1, MaxRate: 1}, nil)
	info.Template.SPCost = cost
	tp, caster, target := skillBattle(info)
	caster.EntityType, caster.MaxSP, caster.CurrentSP = ParticipantTypeCharacter, 150, 80
	return tp, caster, target
}

func TestSpiritIsPaidAndShown(t *testing.T) {
	tp, caster, _ := spiritBattle(50)
	actions := tp.castSkill(caster, &BattleCommand{ActorID: "a", TargetID: "b", SkillID: 1})
	if caster.CurrentSP != 30 {
		t.Fatalf("SP %d, want 30", caster.CurrentSP)
	}
	if shown := actions[0].ToDTO()["sSObj"].(map[string]interface{})[stateUseSP]; shown != 30 {
		t.Errorf("shown %v", shown)
	}
	actions = tp.castSkill(caster, &BattleCommand{ActorID: "a", TargetID: "b", SkillID: 1})
	if caster.CurrentSP != 30 {
		t.Errorf("SP %d after a refused skill", caster.CurrentSP)
	}
	for _, action := range actions {
		if action.ActionType == ActionTypeSkill {
			t.Error("the skill came without the points")
		}
	}
}

func TestCheapSpiritAndMonstersThatPayNone(t *testing.T) {
	tp, caster, target := spiritBattle(100)
	sk := tp.skillGetter.GetSkillInfo(1).Template
	cheap := &BuffRule{ID: 1, Rounds: 3}
	cheap.Add(EffectCheapSpirit, 85)
	tp.holdBuff(caster, caster, cheap)
	if got := caster.spiritCost(sk); got != 15 {
		t.Errorf("cost %d, want 15", got)
	}
	if got := target.spiritCost(sk); got != 0 {
		t.Errorf("a monster pays %d", got)
	}
}

func TestSpiritGrowsAndIsLostWithDeath(t *testing.T) {
	tp, caster, _ := spiritBattle(0)
	if state := caster.spiritFromBlow(10); state["rSp"] != 80+SpiritPerBlow {
		t.Errorf("blow shows %v", state)
	}
	caster.RoundBuffs = []RoundBuff{{Cycle: 1, Rounds: 1, Effect: EffectRegenSP, Percent: 7}}
	tp.battle.CurrentRound = 2
	tp.startRoundBuffs()
	if want := 80 + SpiritPerBlow + SpiritPerRound + 7; caster.CurrentSP != want {
		t.Errorf("SP %d, want %d", caster.CurrentSP, want)
	}
	if SpiritToCarry(caster.CurrentSP) != SpiritAtStart {
		t.Error("more than the start is carried out of a fight")
	}
	caster.TakeDamage(caster.MaxHP)
	if caster.CurrentSP != 0 {
		t.Errorf("a fallen player keeps %d SP", caster.CurrentSP)
	}
}
