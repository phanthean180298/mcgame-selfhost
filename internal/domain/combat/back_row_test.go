package combat

import "testing"

func rowFight(places map[string]int) (*TurnProcessor, map[string]*Participant) {
	battle := NewBattle(BattleTypePVE, 1)
	people := make(map[string]*Participant, len(places))
	for name, place := range places {
		p := &Participant{ID: name, Position: place, Side: SidePlayer, EntityType: ParticipantTypeCharacter, IsAlive: true, CurrentHP: testHP, MaxHP: testHP, Attack: 100, Hit: 1000}
		if place < 10 {
			p.Side, p.EntityType = SideEnemy, ParticipantTypeCreature
		} else if place >= 15 {
			p.EntityType = ParticipantTypePet
		}
		battle.Participants = append(battle.Participants, p)
		people[name] = p
	}
	return NewTurnProcessor(battle, nil), people
}

func TestOneBehindAComradeCannotStrikeOneBehindAnother(t *testing.T) {
	full := map[string]int{"owner": 10, "pet": 15, "behind": 0, "before": 5, "alone": 1}
	blow := &BattleCommand{ActionType: ClientActionAttack}
	closeSkill, farSkill := &SkillInfo{Close: true}, &SkillInfo{}
	skillOrder := &BattleCommand{ActionType: ClientActionSkill}
	for name, test := range map[string]struct {
		actor, target, fallen string
		order                 *BattleCommand
		info                  *SkillInfo
		want                  bool
	}{
		"both covered":           {actor: "owner", target: "behind", order: blow},
		"both covered, by skill": {actor: "owner", target: "behind", order: skillOrder, info: closeSkill},
		"a skill from afar":      {actor: "owner", target: "behind", order: skillOrder, info: farSkill, want: true},
		"catching":               {actor: "owner", target: "behind", order: &BattleCommand{ActionType: ClientActionCatch}, want: true},
		"the front foe":          {actor: "owner", target: "before", order: blow, want: true},
		"nobody before the foe":  {actor: "owner", target: "alone", order: blow, want: true},
		"from the front row":     {actor: "pet", target: "behind", order: blow, want: true},
		"the own pet has fallen": {actor: "owner", target: "behind", fallen: "pet", order: blow, want: true},
		"the front foe is dead":  {actor: "owner", target: "behind", fallen: "before", order: blow, want: true},
	} {
		t.Run(name, func(t *testing.T) {
			tp, people := rowFight(full)
			if fallen := people[test.fallen]; fallen != nil {
				fallen.IsAlive = false
			}
			order := *test.order
			order.ActorID, order.TargetID = test.actor, test.target
			if got := tp.battle.AllowsOrder(&order, test.info); got != test.want {
				t.Fatalf("allowed %v, want %v", got, test.want)
			}
		})
	}
}

func TestAnAutomaticOrderFromTheBackRowTakesNobodyCovered(t *testing.T) {
	tp, people := rowFight(map[string]int{"owner": 10, "pet": 15, "behind": 0, "before": 5, "alone": 1})
	seen := map[string]map[string]bool{"owner": {}, "pet": {}}
	for range 300 {
		for name, foes := range seen {
			foes[SelectReachableTarget(tp.battle, people[name], SideEnemy).ID] = true
		}
	}
	if seen["owner"]["behind"] || len(seen["owner"]) != 2 {
		t.Errorf("from the back row: %v", seen["owner"])
	}
	if len(seen["pet"]) != 3 {
		t.Errorf("from the front row: %v", seen["pet"])
	}
}

func TestOnlyAPetPicksAnotherFoeWhenItsFoeHasFallen(t *testing.T) {
	for actor, moves := range map[string]bool{"pet": true, "owner": false} {
		tp, people := rowFight(map[string]int{"owner": 10, "pet": 15, "fallen": 0, "other": 1})
		people["fallen"].IsAlive = false
		actions := tp.runCommand(people[actor], &BattleCommand{ActorID: actor, TargetID: "fallen", ActionType: ClientActionAttack})
		struck := false
		for _, action := range actions {
			struck = struck || action.TargetID == "other"
		}
		if struck != moves {
			t.Errorf("%s: struck another %v, want %v", actor, struck, moves)
		}
	}
}
