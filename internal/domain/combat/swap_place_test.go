// The order that lets master and pet trade places.
package combat

import "testing"

func TestMasterAndPetTradePlaces(t *testing.T) {
	for _, who := range []string{"owner", "pet"} {
		tp, f := guardFight(guardInfo())
		from, to := f[who].Position, 25-f[who].Position
		actions := tp.runCommand(f[who], &BattleCommand{TargetID: "-1", ActionType: ClientActionPosition})
		if f["owner"].Position != 15 || f["pet"].Position != 10 {
			t.Fatalf("%s: owner %d, pet %d", who, f["owner"].Position, f["pet"].Position)
		}
		sent := actions[0].ToDTO()
		if len(actions) != 1 || sent["bid"] != 14000 || sent["sid"] != from || sent["tid"] != to {
			t.Errorf("%s: sent %v", who, sent)
		}
		if f["enemy"].CurrentHP != testHP {
			t.Errorf("%s: the order struck the enemy", who)
		}
	}
}

func TestNoTradeWithoutALivingPartner(t *testing.T) {
	tp, f := guardFight(guardInfo())
	f["pet"].CurrentHP, f["pet"].IsAlive = 0, false
	actions := tp.runCommand(f["owner"], &BattleCommand{ActionType: ClientActionPosition})
	if f["owner"].Position != 10 || actions[0].BehaviorID == behaviorSwapPlace {
		t.Errorf("position %d, action %+v", f["owner"].Position, actions[0])
	}
}

func TestFacingCell(t *testing.T) {
	for position, want := range map[int]int{0: 5, 4: 9, 7: 2, 10: 15, 14: 19, 16: 11} {
		if got := FacingCell(position); got != want {
			t.Errorf("cell %d faces %d, want %d", position, got, want)
		}
	}
}
