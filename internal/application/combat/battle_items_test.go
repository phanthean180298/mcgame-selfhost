// Battle items carry the numbers of their original texts, and traps raise the catch rate.
package combat

import (
	"testing"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/stats"
)

func TestBattleItemEffects(t *testing.T) {
	cases := map[string]struct {
		id, targets int
		want        combat.SkillRule
	}{
		"plain potion":       {321, 1, combat.SkillRule{FixedHP: 3000}},
		"medicine by level":  {2425, 1, combat.SkillRule{FixedHP: 7500}},
		"three targets":      {2433, 3, combat.SkillRule{FixedMP: 3000}},
		"three by level":     {2684, 3, combat.SkillRule{FixedHP: 10000}},
		"level and share":    {2570, 1, combat.SkillRule{FixedHP: 10000, HealHP: 10}},
		"revival":            {1037, 1, combat.SkillRule{Revive: true, HealHP: 20}},
		"health and mana":    {1136, 1, combat.SkillRule{HealHP: 30, HealMP: 30}},
		"full health":        {2503, 1, combat.SkillRule{HealHP: 100}},
		"half inside battle": {3829, 1, combat.SkillRule{HealHP: 50, HealMP: 50}},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			got := BattleItemEffect(c.id, 100)
			if got == nil || *got.Rule != c.want || got.AreaSize != c.targets {
				t.Fatalf("got %+v", got)
			}
		})
	}
	for _, id := range []int{2037, 2502, 4015, 3946} {
		if BattleItemEffect(id, 100) != nil {
			t.Errorf("item %d must be refused in a battle", id)
		}
	}
	if again := BattleItemEffect(2425, 1); again.Rule.FixedHP != 75 {
		t.Errorf("the amount of an earlier use stayed: %d", again.Rule.FixedHP)
	}
}

func TestTrapsHoldTheirPointsAndRounds(t *testing.T) {
	trap, bait := BattleItemEffect(790, 1).Buff, BattleItemEffect(3400, 1).Buff
	if trap.Rounds != 10 || trap.Props[0] != (combat.BuffProp{Prop: stats.PropCatchPoints, Size: 3, Flat: true}) {
		t.Errorf("trap %+v", trap)
	}
	if bait.Rounds != 5 || bait.Props[0] != (combat.BuffProp{Prop: stats.PropCatchRate, Size: 100, Flat: true}) {
		t.Errorf("bait %+v", bait)
	}
}

func TestHelpedCatchRate(t *testing.T) {
	cases := []struct {
		rate   int
		help   combat.CatchHelp
		helped int
	}{
		{20, combat.CatchHelp{}, 20},
		{20, combat.CatchHelp{Points: 3}, 23},
		{20, combat.CatchHelp{Points: 3, Percent: 50}, 35},
		{60, combat.CatchHelp{Percent: 100}, 95},
		{0, combat.CatchHelp{Points: 10}, 0},
	}
	for _, c := range cases {
		if got := helpedCatchRate(c.rate, c.help); got != c.helped {
			t.Errorf("rate %d with %+v = %d, want %d", c.rate, c.help, got, c.helped)
		}
	}
}
