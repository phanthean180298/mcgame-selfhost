// Shares of MP and HP from the skill table are paid by players and pets and not by creatures; a couple
// skill reaches the married partner and nobody else, and costs nothing when it is refused.
package combat

import (
	"testing"

	"mcgame-server/internal/domain/skill"
)

const coupleSkillID = 3305

func fighter(id string, entity int64, kind ParticipantType, side Side, position int) *Participant {
	p := NewParticipant(id, id, side, kind == ParticipantTypeCreature)
	p.EntityID, p.EntityType, p.Position = entity, kind, position
	p.MaxHP, p.CurrentHP, p.MaxMP, p.CurrentMP = 1000, 1000, 200, 200
	return p
}

func TestTableShareIsPaidByPlayersAndPets(t *testing.T) {
	rule := &SkillRule{ShareMP: 30, ShareHP: 50, NeedHP: 50}
	cases := map[string]struct {
		kind           ParticipantType
		hp, mp         int
		can            bool
		hpLeft, mpLeft int
	}{
		"player":             {ParticipantTypeCharacter, 1000, 200, true, 500, 140},
		"pet":                {ParticipantTypePet, 1000, 200, true, 500, 140},
		"last share of HP":   {ParticipantTypeCharacter, 500, 60, true, 250, 0},
		"creature":           {ParticipantTypeCreature, 100, 10, true, 100, 10},
		"player short of MP": {ParticipantTypeCharacter, 1000, 59, false, 0, 0},
		"player short of HP": {ParticipantTypeCharacter, 499, 200, false, 0, 0},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			p := fighter("a", 1, c.kind, SidePlayer, 1)
			p.CurrentHP, p.CurrentMP = c.hp, c.mp
			if p.canPay(rule) != c.can {
				t.Fatalf("canPay = %v", !c.can)
			}
			if !c.can {
				return
			}
			p.payFor(rule)
			if p.CurrentHP != c.hpLeft || p.CurrentMP != c.mpLeft {
				t.Fatalf("left HP %d MP %d, want %d and %d", p.CurrentHP, p.CurrentMP, c.hpLeft, c.mpLeft)
			}
		})
	}
}

func TestCostNamedInTheTextNeedsTheWholeShareOfHP(t *testing.T) {
	rule := &SkillRule{CostHP: 90, NeedHP: 90}
	cases := map[string]struct {
		kind ParticipantType
		hp   int
		can  bool
	}{
		"pet with enough":    {ParticipantTypePet, 900, true},
		"pet short of HP":    {ParticipantTypePet, 899, false},
		"player short":       {ParticipantTypeCharacter, 2, false},
		"creature as before": {ParticipantTypeCreature, 2, true},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			p := fighter("a", 1, c.kind, SidePlayer, 1)
			p.CurrentHP = c.hp
			if p.canPay(rule) != c.can {
				t.Fatalf("canPay = %v", !c.can)
			}
		})
	}
}

func TestCoupleSkillReachesOnlyThePartner(t *testing.T) {
	cases := map[string]struct {
		partnerID int64
		target    string
		revive    bool
		fallen    bool
		works     bool
	}{
		"heals the partner":        {2, "2", false, false, true},
		"not a friend":             {2, "3", false, false, false},
		"not without marriage":     {0, "2", false, false, false},
		"revives the partner":      {2, "2", true, true, true},
		"no revival while alive":   {2, "2", true, false, false},
		"no healing after falling": {2, "2", false, true, false},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			battle := NewBattle(BattleTypePVE, 1)
			actor := fighter("1", 1, ParticipantTypeCharacter, SidePlayer, 1)
			actor.PartnerID = c.partnerID
			partner := fighter("2", 2, ParticipantTypeCharacter, SidePlayer, 2)
			partner.CurrentHP = 100
			if c.fallen {
				partner.CurrentHP, partner.IsAlive = 0, false
			}
			friend := fighter("3", 3, ParticipantTypeCharacter, SidePlayer, 3)
			friend.CurrentHP = 100
			for _, p := range []*Participant{actor, partner, friend, fighter("npc_11", 9, ParticipantTypeCreature, SideEnemy, 11)} {
				battle.AddParticipant(p)
			}
			tp := NewTurnProcessor(battle, &fakeSkillGetter{infos: map[int]*SkillInfo{coupleSkillID: {
				Template:     &skill.SkillTemplate{ID: coupleSkillID, SkillType: skill.SkillTypeHeal},
				CombatTarget: TargetTeamPlayer, AreaSize: 1, Support: true, OnlyPartner: true,
				Rule: &SkillRule{HealHP: 10, Revive: c.revive, ShareMP: 30},
			}}})
			before := partner.CurrentHP
			tp.executeSkill(actor, &BattleCommand{ActorID: "1", TargetID: c.target, SkillID: coupleSkillID})
			if healed := partner.CurrentHP > before; healed != c.works {
				t.Errorf("partner HP %d from %d, want change %v", partner.CurrentHP, before, c.works)
			}
			if paid := actor.CurrentMP == 140; paid != c.works {
				t.Errorf("MP left %d", actor.CurrentMP)
			}
			if friend.CurrentHP != 100 {
				t.Errorf("friend HP = %d", friend.CurrentHP)
			}
		})
	}
}

func TestCostInHealthIsAShareOfWhatIsLeft(t *testing.T) {
	bomb := fighter("bomb", 1, ParticipantTypeCreature, SideEnemy, 1)
	bomb.MaxHP, bomb.CurrentHP = 120428, 120428
	for _, want := range []int{84300, 59010, 41307} {
		bomb.payFor(&SkillRule{CostHP: 30})
		if bomb.CurrentHP != want {
			t.Fatalf("left %d HP, want %d", bomb.CurrentHP, want)
		}
	}
	for name, rule := range map[string]*SkillRule{"named in the text": {CostHP: 30}, "only in the table": {ShareHP: 30}} {
		pet := fighter("pet", 1, ParticipantTypePet, SidePlayer, 1)
		pet.CurrentHP = 500
		if pet.payFor(rule); pet.CurrentHP != 350 {
			t.Errorf("%s: left %d HP, want 350", name, pet.CurrentHP)
		}
	}
}
