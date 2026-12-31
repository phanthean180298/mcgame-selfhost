package combat

import (
	"fmt"
	"testing"

	"mcgame-server/internal/domain/skill"
)

const chaseTries = 200

func chaseBattle(t *testing.T, side Side, places ...int) (*TurnProcessor, *Participant, []*Participant) {
	t.Helper()
	battle := NewBattle(BattleTypePVE, 1)
	pet := NewParticipant("monkey", "monkey", side, false)
	pet.MaxHP, pet.CurrentHP, pet.Attack, pet.Hit = 1000, 1000, 100, 1000
	battle.AddParticipant(pet)
	foes := []*Participant{}
	other := SideEnemy
	if side == SideEnemy {
		other = SidePlayer
	}
	for _, place := range places {
		foe := NewParticipant(fmt.Sprintf("foe%d", place), "foe", other, false)
		foe.MaxHP, foe.CurrentHP, foe.Position = 1_000_000, 1_000_000, place
		battle.AddParticipant(foe)
		foes = append(foes, foe)
	}
	battle.Start()
	return NewTurnProcessor(battle, oneSkill{&SkillInfo{Template: &skill.SkillTemplate{SkillType: skill.SkillTypeMagic, Multiplier: 1}}}), pet, foes
}

func struckPlaces(t *testing.T, targets []*Participant) map[int]bool {
	t.Helper()
	places := map[int]bool{}
	for _, target := range targets {
		if places[target.Position] {
			t.Fatalf("place %d is struck twice", target.Position)
		}
		places[target.Position] = true
	}
	return places
}

func TestChaseTakesTheMiddleFirstAndTheOthersAtRandom(t *testing.T) {
	for name, one := range map[string]struct {
		side   Side
		places []int
	}{
		"monsters":                  {SidePlayer, []int{5, 2, 1, 4, 3, 0}},
		"players on the first side": {SideEnemy, []int{15, 11, 12, 16, 17, 10}},
	} {
		t.Run(name, func(t *testing.T) {
			tp, pet, foes := chaseBattle(t, one.side, one.places...)
			middle := foes[len(foes)-1].Position
			others := map[int]bool{}
			for range chaseTries {
				got := struckPlaces(t, tp.chaseTargets(pet, 3, true))
				if len(got) != 3 || !got[middle] {
					t.Fatalf("struck %v, want the middle %d and two others", got, middle)
				}
				for place := range got {
					others[place] = true
				}
			}
			if len(others) != len(foes) {
				t.Fatalf("only %v were ever struck", others)
			}
		})
	}
}

func TestChaseWithoutTheMiddleStrikesThreeAtRandom(t *testing.T) {
	tp, pet, foes := chaseBattle(t, SidePlayer, 0, 1, 2, 3, 5)
	foes[0].TakeDamage(foes[0].CurrentHP)
	for range chaseTries {
		if got := struckPlaces(t, tp.chaseTargets(pet, 3, true)); len(got) != 3 || got[0] {
			t.Fatalf("struck %v", got)
		}
	}
}

func TestChaseStrikesFewerWhenFewerStand(t *testing.T) {
	tp, pet, _ := chaseBattle(t, SidePlayer, 2, 0)
	if got := struckPlaces(t, tp.chaseTargets(pet, 3, true)); len(got) != 2 {
		t.Fatalf("struck %v", got)
	}
}

func TestOtherChasesStayRandom(t *testing.T) {
	tp, pet, _ := chaseBattle(t, SidePlayer, 0, 1, 2, 3, 4)
	missed := false
	for range chaseTries {
		missed = missed || !struckPlaces(t, tp.chaseTargets(pet, 3, false))[0]
	}
	if !missed {
		t.Fatal("the middle was struck every time")
	}
}

func TestKillWithTheNamedSkillChasesTheBossOnce(t *testing.T) {
	tp, pet, foes := chaseBattle(t, SidePlayer, 1, 2, 3, 4, 0)
	buff := always(EffectChaseOnKill, 3)
	buff.TriggerSkillID, buff.SkillID, buff.MiddleFirst = 7, 8, true
	pet.RoundBuffs = []RoundBuff{buff}
	pet.applyRoundBuffs(1)
	foes[0].TakeDamage(foes[0].CurrentHP)
	killing := strike(pet, foes[0], 5000)
	killing[0].ActionType, killing[0].SkillID = ActionTypeSkill, 7

	struck := map[string]int{}
	for _, action := range tp.afterAttack(pet, killing) {
		if action.ActionType == ActionTypeSkill && action.SkillID == 8 && action.Damage > 0 {
			struck[action.TargetID]++
		}
	}

	if len(struck) != 3 || struck["foe0"] != 1 || struck["foe1"] != 0 {
		t.Fatalf("struck %v, want the boss and two others", struck)
	}
}
