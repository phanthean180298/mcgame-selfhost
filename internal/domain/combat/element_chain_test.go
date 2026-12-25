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
	for element, mark := range chainMarks {
		if caster.hasChainMark(element) {
			return mark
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
		{"dark without a known element lights nothing", skill.ChainSingle, elementDark, 300, 3002, 1000, 0},
	}
	for _, c := range cases {
		if got := litMark(chainSkill(c.kind, c.element, c.cost), c.mp, c.hp); got != c.want {
			t.Errorf("%s: mark %d, want %d", c.name, got, c.want)
		}
	}
}

func TestChainedSkillHurtsMoreInTheNextRoundOnly(t *testing.T) {
	info := chainSkill(skill.ChainSingle, elementEarth, 60)
	tp, caster, _ := skillBattle(info)
	if tp.chainedShare(caster, info.Template) != 0 {
		t.Fatal("no element is lit yet")
	}
	caster.lastTurn = tp.battle.CurrentRound
	tp.holdBuff(caster, caster, &BuffRule{ID: chainMarks[elementEarth], Rounds: chainMarkRounds})
	if got := tp.chainedShare(caster, info.Template); got != chainPercent {
		t.Errorf("chain %v, want %v", got, chainPercent)
	}
	caster.activeEffects = []RoundBuff{{Effect: EffectElementChain, Percent: 40}}
	if got := tp.chainedShare(caster, info.Template); got != 120 {
		t.Errorf("chain with the passive %v, want 120", got)
	}
	if left := caster.timedBuffs[0].until - tp.battle.CurrentRound; left != 1 {
		t.Errorf("the element lasts %d rounds more, want 1", left)
	}
}
