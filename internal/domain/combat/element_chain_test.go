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

func TestElementsLightAsTheGuideSays(t *testing.T) {
	cases := []struct {
		name          string
		kind          skill.ChainKind
		element, cost int
		mp, hp, want  int
	}{
		{"single level 7 on a multiple of three lights earth", skill.ChainSingle, elementWind, 100, 3000, 1000, 2467},
		{"single level 7 one off stays dark", skill.ChainSingle, elementWind, 100, 3001, 1000, 0},
		{"single level 4 on two more lights water", skill.ChainSingle, elementEarth, 60, 3002, 1000, 2470},
		{"small group level 7 on a multiple lights fire", skill.ChainSmallGroup, elementWater, 200, 3000, 1000, 2468},
		{"large group level 5 on two more lights wind", skill.ChainLargeGroup, elementFire, 200, 3002, 1000, 2469},
		{"HP of four times and three lights light", skill.ChainSingle, elementWind, 100, 3000, 1003, 2465},
		{"light lights dark", skill.ChainLargeGroup, elementLight, 1250, 3002, 1000, 2466},
	}
	for _, c := range cases {
		if got := litMark(chainSkill(c.kind, c.element, c.cost), c.mp, c.hp); got != c.want {
			t.Errorf("%s: mark %d, want %d", c.name, got, c.want)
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

func TestChainLivesOnAsTheGuideSays(t *testing.T) {
	const lights, hides = 3002, 3001
	cases := []struct {
		name             string
		awaited, element int
		mp, want         int
	}{
		{"a chained skill that lights nothing still awaits the next element", elementFire, elementFire, hides, elementWind},
		{"a skill of another element that lights nothing breaks the chain", elementFire, elementWater, hides, 0},
		{"a skill of another element that lights starts a new chain", elementFire, elementEarth, lights, elementWater},
		{"hidden light awaits dark", elementLight, elementLight, hides, elementDark},
	}
	for _, c := range cases {
		info := chainSkill(skill.ChainSingle, c.element, 60)
		tp, caster, _ := skillBattle(info)
		caster.MaxMP, caster.CurrentMP, caster.CurrentHP, caster.AwaitedElement = 9000, c.mp, 1000, c.awaited
		cast(tp, caster, "b")
		if caster.AwaitedElement != c.want {
			t.Errorf("%s: awaits %d, want %d", c.name, caster.AwaitedElement, c.want)
		}
	}
}

func TestChainWaitsThroughRoundsAndItsOldSignGoes(t *testing.T) {
	info := chainSkill(skill.ChainSingle, elementEarth, 60)
	tp, caster, _ := skillBattle(info)
	caster.MaxMP, caster.CurrentMP, caster.CurrentHP = 9000, 3002, 1000
	cast(tp, caster, "b")
	for range 5 {
		tp.battle.NextRound()
		tp.dropTimedBuffs(caster)
	}
	if caster.AwaitedElement != elementWater || len(caster.timedBuffs) != 1 {
		t.Fatalf("awaits %d with %d signs, want water with its sign", caster.AwaitedElement, len(caster.timedBuffs))
	}
	actions := tp.lightElement(caster, &skill.SkillTemplate{Chain: skill.ChainSmallGroup, Element: elementWater})
	if len(actions) != 1 || actions[0].TargetState[stateBuffDrop] == nil {
		t.Errorf("the old sign is not taken away: %v", actions)
	}
	if caster.AwaitedElement != elementFire {
		t.Errorf("awaits %d, want fire", caster.AwaitedElement)
	}
}
