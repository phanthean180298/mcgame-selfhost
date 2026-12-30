package combat

import "testing"

func TestWhoGetsNoOrderInTimeStrikesARandomFoe(t *testing.T) {
	for _, kind := range []ParticipantType{ParticipantTypeCharacter, ParticipantTypePet} {
		struck := map[string]int{}
		for range 200 {
			tp, knight, _, _, _ := boundBattle(100)
			knight.EntityType = kind
			for _, action := range tp.executeCommand(knight, &BattleCommand{ActorID: knight.ID, ActionType: ClientActionTimeout}) {
				if action.ActorID == knight.ID && action.ActionType == ActionTypeAttack {
					struck[action.TargetID]++
					break
				}
			}
		}
		if struck["foe"] < 50 || struck["other"] < 50 || struck["foe"]+struck["other"] != 200 {
			t.Errorf("kind %d struck %v", kind, struck)
		}
	}
}

func TestWhoGetsNoOrderAndReachesNobodyStands(t *testing.T) {
	tp, knight, _, foe, other := boundBattle(100)
	foe.IsAlive, other.IsAlive = false, false
	actions := tp.executeCommand(knight, &BattleCommand{ActorID: knight.ID, ActionType: ClientActionTimeout})
	if len(actions) != 1 || actions[0].ActionType != ActionTypeDefend {
		t.Fatalf("%+v", actions)
	}
}
