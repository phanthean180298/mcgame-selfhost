// The element chain of the Marksman: when a skill lights an element, which one, and what it is worth in the next round.
package combat

import (
	"testing"

	"mcgame-server/internal/domain/skill"
)

func chainSkill(kind skill.ChainKind, element, cost int) *SkillInfo {
	info := strikeInfo(SkillRule{MinRate: 1, MaxRate: 1}, nil)
	info.Template.Chain, info.Template.Element, info.Template.MPCost = kind, element, cost
	return info
}

func litMark(info *SkillInfo, mp, hp int) int {
	tp, caster, _ := skillBattle(info)
	caster.MaxMP, caster.CurrentMP, caster.CurrentHP = 9000, mp, hp
	cast(tp, caster, "b")
	for _, held := range caster.timedBuffs {
		if isChainMark(held) {
			return held.rule.ID
		}
	}
	return 0
}

func TestEveryElementSkillLightsWhateverIsLeft(t *testing.T) {
	cases := []struct {
		name    string
		kind    skill.ChainKind
		element int
		want    []int
	}{
		{"wind lights earth or light", skill.ChainSingle, elementWind, []int{2467, 2465}},
		{"earth lights water or light", skill.ChainSmallGroup, elementEarth, []int{2470, 2465}},
		{"water lights fire or light", skill.ChainSmallGroup, elementWater, []int{2468, 2465}},
		{"fire lights wind or light", skill.ChainLargeGroup, elementFire, []int{2469, 2465}},
		{"light lights dark alone", skill.ChainLargeGroup, elementLight, []int{2466}},
	}
	for _, c := range cases {
		seen := map[int]bool{}
		for i := range 120 {
			seen[litMark(chainSkill(c.kind, c.element, 100), 3000+i%3, 1000+i%4)] = true
		}
		if len(seen) != len(c.want) {
			t.Errorf("%s: lit %v, want %v", c.name, seen, c.want)
		}
		for _, mark := range c.want {
			if !seen[mark] {
				t.Errorf("%s: never lit %d", c.name, mark)
			}
		}
	}
}

func TestDarkLightsOneOfTheBasicElements(t *testing.T) {
	seen := map[int]bool{}
	for range 200 {
		seen[litMark(chainSkill(skill.ChainSingle, elementDark, 300), 3002, 1000)] = true
	}
	if len(seen) != len(basicElements) || seen[chainMarks[elementLight]] || seen[chainMarks[elementDark]] || seen[0] {
		t.Errorf("dark lit %v, want each of the four basic elements", seen)
	}
}

func TestChainSize(t *testing.T) {
	info := chainSkill(skill.ChainSingle, elementEarth, 60)
	tp, caster, _ := skillBattle(info)
	if tp.chainedShare(caster, info.Template) != 0 {
		t.Fatal("no element is awaited yet")
	}
	caster.AwaitedElement = elementEarth
	if got := tp.chainedShare(caster, info.Template); got != chainPercent {
		t.Errorf("chain %v, want %v", got, chainPercent)
	}
	caster.activeEffects = []RoundBuff{{Effect: EffectElementChain, Percent: 40}}
	if got := tp.chainedShare(caster, info.Template); got != 120 {
		t.Errorf("chain with the passive %v, want 120", got)
	}
}

func TestASkillOfAnotherElementStartsANewChain(t *testing.T) {
	info := chainSkill(skill.ChainSingle, elementLight, 60)
	tp, caster, _ := skillBattle(info)
	caster.MaxMP, caster.CurrentMP, caster.CurrentHP, caster.AwaitedElement = 9000, 3001, 1000, elementFire
	cast(tp, caster, "b")
	if caster.AwaitedElement != elementDark {
		t.Errorf("awaits %d, want dark", caster.AwaitedElement)
	}
}

func TestChainWaitsThroughRoundsAndItsOldSignGoes(t *testing.T) {
	info := chainSkill(skill.ChainSingle, elementLight, 60)
	tp, caster, _ := skillBattle(info)
	caster.MaxMP, caster.CurrentMP, caster.CurrentHP = 9000, 3002, 1000
	cast(tp, caster, "b")
	for range 5 {
		tp.battle.NextRound()
		tp.dropTimedBuffs(caster)
	}
	if caster.AwaitedElement != elementDark || len(caster.timedBuffs) != 1 || caster.timedBuffs[0].rule.ID != chainMarks[elementDark] {
		t.Fatalf("awaits %d with %d signs, want dark with its sign", caster.AwaitedElement, len(caster.timedBuffs))
	}
	actions := tp.lightElement(caster, &skill.SkillTemplate{Chain: skill.ChainSmallGroup, Element: elementLight})
	if len(actions) != 3 || actions[0].TargetState[stateBuffDrop] == nil {
		t.Errorf("the old sign is not taken away: %v", actions)
	}
	if caster.AwaitedElement != elementDark {
		t.Errorf("awaits %d, want dark", caster.AwaitedElement)
	}
}

func TestLightingShowsTheChainStateForOneMoreRound(t *testing.T) {
	info := chainSkill(skill.ChainSingle, elementLight, 60)
	tp, caster, _ := skillBattle(info)
	caster.MaxMP, caster.CurrentMP = 9000, 3000
	cast(tp, caster, "b")
	holds := func() bool {
		for _, held := range caster.timedBuffs {
			if held.rule.ID == chainStateID {
				return true
			}
		}
		return false
	}
	if !holds() {
		t.Fatal("the chain state is not shown after lighting")
	}
	for range 3 {
		tp.battle.NextRound()
		tp.dropTimedBuffs(caster)
	}
	if holds() {
		t.Error("the chain state never goes")
	}
}

func TestTheElementGoesWithTheNameOfTheSkill(t *testing.T) {
	named, plain := &BattleAction{SkillName: "Phi Vũ"}, &BattleAction{}
	tellElement([]*BattleAction{named, plain}, &skill.SkillTemplate{Element: elementWater})
	if got := named.ToDTO()["sSObj"].(map[string]interface{})[stateElement]; got != elementWater {
		t.Errorf("element %v, want water", got)
	}
	if plain.SourceState != nil {
		t.Error("an action without a skill tells an element")
	}
}
