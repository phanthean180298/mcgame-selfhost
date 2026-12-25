package combat

import (
	"testing"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/stats"
)

func TestParalysisIsResistedLikeTheOtherStates(t *testing.T) {
	if rate := stateRates[paralysisState]; rate.resist != stats.PropResistLight || rate.boost != stats.PropLightAcc {
		t.Fatalf("state 70 reads %+v", rate)
	}

	person := &combat.Participant{EffStats: stats.NewEffectiveStats()}
	addCharacterRates(person, &character.Character{FinalResiLight: 10, FinalLight: 4})
	if resist, boost := person.EffStats.Get(stats.PropResistLight), person.EffStats.Get(stats.PropLightAcc); resist != 100 || boost != 40 {
		t.Errorf("character: resist %d, boost %d", resist, boost)
	}
	if petRateProps["finalResiLight"] != stats.PropResistLight || petRateProps["finalLight"] != stats.PropLightAcc {
		t.Error("a pet's paralysis rates are not read")
	}
}
