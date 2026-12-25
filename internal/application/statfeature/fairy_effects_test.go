// Open-sourced by BaoLT

package statfeature

import (
	"testing"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata/models"
)

func TestFairyEffectUsesTheNumbersOfItsLevel(t *testing.T) {
	skill := &models.SkillTemplate{CodeName: "skill_elf_7", Level: 2, BuffRound: 2}
	buff, ok := fairyEffectBuff(skill, 3, 1)
	want := combat.RoundBuff{Slot: 3, Cycle: 5, Rounds: 2, Effect: combat.EffectBreakDefence, Percent: 15, Chance: 70, Shown: 2778}
	if !ok || buff != want {
		t.Fatalf("buff = %+v, want %+v", buff, want)
	}
	if _, ok := fairyEffectBuff(&models.SkillTemplate{CodeName: "skill_elf_2", Level: 1}, 0, 1); ok {
		t.Fatal("a skill with a stat buff has no effect entry")
	}
}

func TestBlessingIsStrongerOnTheDoctor(t *testing.T) {
	skill := &models.SkillTemplate{CodeName: "skill_elf_6", Level: 1, BuffRound: 2}
	if buff, _ := fairyEffectBuff(skill, 0, doctorClass); buff.Percent != 6.5 {
		t.Fatalf("doctor resist = %v, want 6.5", buff.Percent)
	}
}
