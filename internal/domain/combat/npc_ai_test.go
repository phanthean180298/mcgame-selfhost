// Tests of how the monsters of a boss fight choose their skills.
package combat

import (
	"testing"

	domainskill "mcgame-server/internal/domain/skill"
	"mcgame-server/internal/domain/stats"
)

const aiCreature = 77

type hunterGetter struct{ fakeSkillGetter }

func (h *hunterGetter) HuntsStrongest(int) bool { return true }

func aiFight(bossFlag int) (*Battle, *Participant, *Participant) {
	battle := NewBattle(BattleTypePVE, 20)
	player := NewParticipant("player", "player", SidePlayer, false)
	boss := NewParticipant("boss", "boss", SideEnemy, true)
	boss.EntityID, boss.BossFlag = aiCreature, bossFlag
	for _, p := range []*Participant{player, boss} {
		p.IsAlive, p.MaxHP, p.CurrentHP, p.MaxMP, p.CurrentMP = true, 1000, 1000, 100, 100
		battle.AddParticipant(p)
	}
	return battle, player, boss
}

func aiWith(infos map[int]*SkillInfo) *NPCAISelector {
	ids := []int{}
	for id, info := range infos {
		info.Template.ID = id
		ids = append(ids, id)
	}
	return NewNPCAISelector(&fakeSkillGetter{infos: infos, creatureMap: map[int][]int{aiCreature: ids}})
}

func blow(cost int) *SkillInfo {
	return &SkillInfo{Template: &domainskill.SkillTemplate{MPCost: cost}, CombatTarget: TargetEnemy, AreaSize: 1}
}

func help(target TargetType, rule SkillRule, buff *BuffRule) *SkillInfo {
	return &SkillInfo{Template: &domainskill.SkillTemplate{}, CombatTarget: target, AreaSize: 1, Support: true, Rule: &rule, Buff: buff}
}

func TestBossUsesItsSkillsAndOrdinaryMonstersDoNot(t *testing.T) {
	for flag, want := range map[int]int{1: ClientActionSkill, 0: ClientActionAttack} {
		battle, _, boss := aiFight(flag)
		if got := aiWith(map[int]*SkillInfo{5: blow(10)}).SelectCommand(boss, battle).ActionType; got != want {
			t.Fatalf("boss flag %d: action %d, want %d", flag, got, want)
		}
	}
}

func TestFollowersOfABossUseSkillsToo(t *testing.T) {
	battle, _, boss := aiFight(0)
	leader := NewParticipant("leader", "leader", SideEnemy, true)
	leader.BossFlag, leader.IsAlive = 1, true
	battle.AddParticipant(leader)
	if got := aiWith(map[int]*SkillInfo{5: blow(0)}).SelectCommand(boss, battle).SkillID; got != 5 {
		t.Fatalf("skill %d, want 5", got)
	}
}

func TestBossStrikesPlainlyWithoutManaOrSkills(t *testing.T) {
	battle, _, boss := aiFight(1)
	for name, ai := range map[string]*NPCAISelector{"mana": aiWith(map[int]*SkillInfo{5: blow(101)}), "none": aiWith(nil), "no getter": NewNPCAISelector(nil)} {
		if got := ai.SelectCommand(boss, battle); got.ActionType != ClientActionAttack || got.TargetID != "player" {
			t.Fatalf("%s: %+v, want a plain blow at the player", name, got)
		}
	}
}

func TestBossSpreadsItsSkills(t *testing.T) {
	battle, _, boss := aiFight(1)
	ai, used := aiWith(map[int]*SkillInfo{5: blow(0), 6: blow(0), 7: blow(0)}), map[int]int{}
	for range 3000 {
		used[ai.SelectCommand(boss, battle).SkillID]++
	}
	for _, id := range []int{5, 6, 7} {
		if used[id] < 800 || used[id] > 1200 {
			t.Fatalf("skill %d used %d times of 3000, want about 1000", id, used[id])
		}
	}
}

func TestBossHelpsOnlyWhenItIsOfUse(t *testing.T) {
	good := &BuffRule{ID: 9, Good: true, Props: []BuffProp{{Prop: stats.PropPhysAtk, Size: 50}}}
	fallen := func(b *Battle, _ *Participant) {
		ally := NewParticipant("ally", "ally", SideEnemy, true)
		ally.IsAlive, ally.MaxHP = false, 100
		b.AddParticipant(ally)
	}
	afterDeath := help(TargetSelf, SkillRule{}, good)
	afterDeath.WhenAllyFell = true
	cases := map[string]struct {
		skill   *SkillInfo
		makeUse func(*Battle, *Participant)
		before  bool
	}{
		"heal":         {help(TargetTeam, SkillRule{HealHP: 30}, nil), func(_ *Battle, p *Participant) { p.CurrentHP = 500 }, false},
		"revive":       {help(TargetTeam, SkillRule{Revive: true}, nil), fallen, false},
		"brother":      {afterDeath, fallen, false},
		"strengthen":   {help(TargetSelf, SkillRule{}, good), nil, true},
		"curse":        {help(TargetEnemy, SkillRule{}, &BuffRule{ID: 10, Status: StatusSleep}), nil, true},
		"cleanse":      {help(TargetTeam, SkillRule{Cleanse: 1}, nil), func(_ *Battle, p *Participant) { p.timedBuffs = []timedBuff{{rule: &BuffRule{ID: 3}}} }, false},
		"no known use": {help(TargetTeam, SkillRule{}, nil), nil, false},
	}
	for name, c := range cases {
		battle, _, boss := aiFight(1)
		ai := aiWith(map[int]*SkillInfo{5: c.skill})
		if got := ai.trySkillCommand(boss, battle) != nil; got != c.before {
			t.Fatalf("%s before: used %v, want %v", name, got, c.before)
		}
		if c.makeUse == nil {
			continue
		}
		c.makeUse(battle, boss)
		if ai.trySkillCommand(boss, battle) == nil {
			t.Fatalf("%s: not used when it is of use", name)
		}
	}
}

func TestBossDoesNotRepeatAStateItHolds(t *testing.T) {
	battle, _, boss := aiFight(1)
	good := &BuffRule{ID: 9, Good: true}
	boss.timedBuffs = []timedBuff{{rule: good}}
	if got := aiWith(map[int]*SkillInfo{5: help(TargetSelf, SkillRule{}, good)}).trySkillCommand(boss, battle); got != nil {
		t.Fatalf("used %+v while the state still holds", got)
	}
}

func TestAtulaHuntsTheFastestAndTheStrongest(t *testing.T) {
	battle, player, boss := aiFight(1)
	player.Speed, player.Attack = 10, 10
	for id, set := range map[string]func(*Participant){"fast": func(p *Participant) { p.Speed = 500 }, "strong": func(p *Participant) { p.MagicAttack = 900 }} {
		p := NewParticipant(id, id, SidePlayer, false)
		p.IsAlive, p.CurrentHP, p.MaxHP = true, 100, 100
		p.Speed, p.Attack, p.MagicAttack = 5, 5, 5
		set(p)
		battle.AddParticipant(p)
	}
	getter := &hunterGetter{fakeSkillGetter{infos: map[int]*SkillInfo{5: blow(0)}, creatureMap: map[int][]int{aiCreature: {5}}}}
	seen := map[string]bool{}
	for range 200 {
		seen[NewNPCAISelector(getter).SelectCommand(boss, battle).TargetID] = true
	}
	if !seen["fast"] || !seen["strong"] || seen["player"] {
		t.Fatalf("hunted %v, want only the fastest and the strongest", seen)
	}
}

func TestLifeCapLimitsABlow(t *testing.T) {
	battle, player, boss := aiFight(1)
	boss.Attack, boss.Hit = 1000000, 100000
	tp := NewTurnProcessor(battle, &fakeSkillGetter{infos: map[int]*SkillInfo{5: {
		Template: &domainskill.SkillTemplate{ID: 5, Multiplier: 1}, CombatTarget: TargetEnemy, Rule: &SkillRule{MinRate: 1, MaxRate: 1, LifeCap: 60},
	}}})
	for range 50 {
		if got := tp.strike(boss, player, &domainskill.SkillTemplate{ID: 5, Multiplier: 1}, 1).Damage; got > 600 {
			t.Fatalf("damage %d, want at most 600", got)
		}
	}
}
