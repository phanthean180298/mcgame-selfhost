// Items used in a battle reach the chosen pet, teammate or fallen fighter, and stay in the bag when
// there is nobody they can work on.
package combat

import (
	"testing"

	"mcgame-server/internal/domain/skill"
)

type bagStub struct {
	effect *SkillInfo
	taken  int
	owner  int64
}

func (b *bagStub) PrepareItem(owner int64, _ int) *ItemUse {
	b.owner = owner
	return &ItemUse{Effect: b.effect, Take: func() bool { b.taken++; return true }}
}

func itemFight(effect *SkillInfo) (*TurnProcessor, *bagStub, map[string]*Participant) {
	battle := NewBattle(BattleTypePVE, 1)
	fighters := map[string]*Participant{
		"owner": fighter("1", 1, ParticipantTypeCharacter, SidePlayer, 10),
		"pet":   fighter("1_pet", 11, ParticipantTypePet, SidePlayer, 15),
		"mate":  fighter("2", 2, ParticipantTypeCharacter, SidePlayer, 11),
		"enemy": fighter("npc", 3, ParticipantTypeCreature, SideEnemy, 0),
	}
	fighters["pet"].OwnerID = 1
	for _, p := range fighters {
		p.CurrentHP, p.CurrentMP, p.MaxSP = 100, 20, 150
		battle.AddParticipant(p)
	}
	tp := NewTurnProcessor(battle, nil)
	bag := &bagStub{effect: effect}
	tp.SetItemHandler(bag)
	return tp, bag, fighters
}

func medicine(rule SkillRule, target TargetType) *SkillInfo {
	return &SkillInfo{Template: &skill.SkillTemplate{SkillType: skill.SkillTypeHeal}, CombatTarget: target, AreaSize: 1, Rule: &rule, Support: true}
}

func TestItemReachesTheChosenFighter(t *testing.T) {
	cases := map[string]struct {
		actor, target, healed string
	}{
		"pet by place":           {"owner", "15", "pet"},
		"teammate by place":      {"owner", "11", "mate"},
		"teammate by id":         {"owner", "2", "mate"},
		"nobody chosen":          {"owner", "-1", "owner"},
		"enemy chosen":           {"owner", "0", "owner"},
		"pet gives to its owner": {"pet", "10", "owner"},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			tp, bag, fighters := itemFight(medicine(SkillRule{FixedHP: 50, HealHP: 10, FixedMP: 30}, TargetTeam))
			actions := tp.executeItem(fighters[c.actor], &BattleCommand{TargetID: c.target, ItemSlot: 77})
			for key, p := range fighters {
				hp, mp := 100, 20
				if key == c.healed {
					hp, mp = 250, 50
				}
				if p.CurrentHP != hp || p.CurrentMP != mp {
					t.Errorf("%s has HP %d MP %d, want %d and %d", key, p.CurrentHP, p.CurrentMP, hp, mp)
				}
			}
			first := actions[0]
			if bag.taken != 1 || first.ActionType != ActionTypeItem || first.SkillID != 77 || first.TargetPosition != fighters[c.healed].Position {
				t.Errorf("taken %d, action %+v", bag.taken, first)
			}
			if dto := first.ToDTO()["tSObj"].(map[string]interface{}); dto["rHp"] != 250 || dto["rMp"] != 50 {
				t.Errorf("shown %v", dto)
			}
		})
	}
}

func TestItemRaisesTheDead(t *testing.T) {
	tp, bag, fighters := itemFight(medicine(SkillRule{Revive: true, HealHP: 20}, TargetTeam))
	tp.executeItem(fighters["owner"], &BattleCommand{TargetID: "11"})
	if bag.taken != 0 {
		t.Fatal("the medicine was spent although nobody has fallen")
	}
	fighters["mate"].TakeDamage(1000)
	tp.executeItem(fighters["owner"], &BattleCommand{TargetID: "11"})
	if bag.taken != 1 || !fighters["mate"].IsAlive || fighters["mate"].CurrentHP != 200 {
		t.Fatalf("taken %d, mate %+v", bag.taken, fighters["mate"])
	}
}

func TestMedicineIsKeptWhenTheTargetHasFallen(t *testing.T) {
	tp, bag, fighters := itemFight(medicine(SkillRule{FixedHP: 50}, TargetTeam))
	fighters["pet"].TakeDamage(1000)
	tp.executeItem(fighters["owner"], &BattleCommand{TargetID: "15"})
	if bag.taken != 0 || fighters["pet"].IsAlive {
		t.Fatalf("taken %d", bag.taken)
	}
}

func TestItemForPlayersGoesToTheMasterOfThePet(t *testing.T) {
	tp, bag, fighters := itemFight(medicine(SkillRule{HealSP: 15}, TargetTeamPlayer))
	tp.executeItem(fighters["pet"], &BattleCommand{TargetID: "15"})
	if bag.taken != 1 || fighters["owner"].CurrentSP != 15 || fighters["pet"].CurrentSP != 0 {
		t.Fatalf("taken %d, owner SP %d", bag.taken, fighters["owner"].CurrentSP)
	}
}

func TestItemTurnsLifeAndManaIntoEachOther(t *testing.T) {
	tp, _, fighters := itemFight(medicine(SkillRule{LifeToMana: 10}, TargetTeam))
	tp.executeItem(fighters["owner"], &BattleCommand{TargetID: "11"})
	if mate := fighters["mate"]; mate.CurrentHP != 90 || mate.CurrentMP != 30 {
		t.Fatalf("HP %d MP %d", mate.CurrentHP, mate.CurrentMP)
	}
	tp, _, fighters = itemFight(medicine(SkillRule{ManaToLife: 10}, TargetTeam))
	tp.executeItem(fighters["owner"], &BattleCommand{TargetID: "11"})
	if mate := fighters["mate"]; mate.CurrentHP != 102 || mate.CurrentMP != 18 {
		t.Fatalf("HP %d MP %d", mate.CurrentHP, mate.CurrentMP)
	}
}

func TestItemComesFromTheBagOfTheMaster(t *testing.T) {
	for actor, want := range map[string]int64{"owner": 1, "mate": 2, "pet": 1} {
		tp, bag, fighters := itemFight(medicine(SkillRule{FixedHP: 50}, TargetTeam))
		tp.executeItem(fighters[actor], &BattleCommand{TargetID: "-1", ItemSlot: 77})
		if bag.owner != want {
			t.Errorf("%s: bag of %d, want %d", actor, bag.owner, want)
		}
	}
}
