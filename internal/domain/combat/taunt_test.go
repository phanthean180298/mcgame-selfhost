package combat

import "testing"

func tauntedFoe(kind ParticipantType) (tp *TurnProcessor, knight, friend, foe *Participant) {
	tp, knight, friend, foe, _ = boundBattle(100)
	foe.EntityType = kind
	tp.statusManager.AddEffect(foe.ID, &StatusEffect{Type: StatusTaunt, Duration: 2, SourceID: friend.ID})
	return tp, knight, friend, foe
}

func strikes(t *testing.T, actions []*BattleAction, target string) {
	t.Helper()
	for _, action := range actions {
		if action.ActorID == "foe" && action.ActionType == ActionTypeAttack {
			if action.TargetID != target {
				t.Fatalf("the blow went to %s, want %s", action.TargetID, target)
			}
			return
		}
	}
	t.Fatalf("no plain blow at %s: %+v", target, actions[0])
}

func TestTheTauntedStrikesTheTaunterWhateverWasOrdered(t *testing.T) {
	for _, kind := range []ParticipantType{ParticipantTypeCreature, ParticipantTypePet, ParticipantTypeCharacter} {
		for _, cmd := range []*BattleCommand{
			{TargetID: "foe", ActionType: ClientActionSkill, SkillID: healSkill},
			{TargetID: "other", ActionType: ClientActionSkill, SkillID: healSkill},
			{TargetID: "knight", ActionType: ClientActionSkill, SkillID: blowSkill},
			{TargetID: "knight", ActionType: ClientActionAttack},
			{ActionType: ClientActionDefend}, {ActionType: ClientActionTimeout}, {ActionType: ClientActionPosition},
		} {
			tp, _, friend, foe := tauntedFoe(kind)
			tp.defendingIDs[foe.ID] = true
			strikes(t, tp.executeCommand(foe, cmd), friend.ID)
			if tp.defendingIDs[foe.ID] {
				t.Fatal("who strikes does not defend")
			}
		}
	}
}

func TestTheTauntedStrikesTheTaunterAlsoWhenTheChosenFoeHasFallen(t *testing.T) {
	tp, knight, friend, foe := tauntedFoe(ParticipantTypeCreature)
	knight.IsAlive = false
	strikes(t, tp.executeCommand(foe, &BattleCommand{TargetID: knight.ID, ActionType: ClientActionAttack}), friend.ID)
}

func TestAMonsterWhoseTaunterIsGoneStrikesAnotherFoe(t *testing.T) {
	for name, leave := range map[string]func(*TurnProcessor, *Participant){
		"fallen": func(_ *TurnProcessor, taunter *Participant) { taunter.IsAlive = false },
		"bound": func(tp *TurnProcessor, taunter *Participant) {
			taunter.timedBuffs = append(taunter.timedBuffs, timedBuff{rule: &BuffRule{ID: 1628, Status: StatusBound}})
		},
	} {
		t.Run(name, func(t *testing.T) {
			tp, knight, friend, foe := tauntedFoe(ParticipantTypeCreature)
			leave(tp, friend)
			strikes(t, order(tp, foe, healSkill, foe.ID), knight.ID)
		})
	}
}

func TestASilencedMonsterDoesNotLoseItsTurnToAFriendlySkill(t *testing.T) {
	tp, knight, friend, foe, _ := boundBattle(100)
	friend.IsAlive = false
	tp.statusManager.AddEffect(foe.ID, &StatusEffect{Type: StatusSilence, Duration: 2})
	strikes(t, order(tp, foe, healSkill, foe.ID), knight.ID)
}

func TestTheTauntedMayStillFlee(t *testing.T) {
	tp, _, _, foe := tauntedFoe(ParticipantTypeCharacter)
	flee := &BattleCommand{ActionType: ClientActionEscape}
	if got := tp.underTaunt(foe, flee); got != flee {
		t.Fatalf("got %+v", got)
	}
}
