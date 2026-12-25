// Tests that an admin change to an online player keeps the numbers of the gear on the character sheet.
package adminhttp

import (
	"context"
	"testing"

	"mcgame-server/internal/domain/character"
)

type fakeStats struct {
	bonuses character.EquipmentStatBonuses
}

func (fakeStats) ApplyCharacterElementState(context.Context, *character.Character)  {}
func (fakeStats) ApplyCharacterMakerSetState(context.Context, *character.Character) {}
func (f fakeStats) AggregateEquipmentStats(context.Context, int64) character.EquipmentStatBonuses {
	return f.bonuses
}

func TestUPPPayload_CountsTheGear(t *testing.T) {
	player := &character.Character{ID: 1, Level: 160, Strength: 174}
	bonuses := character.NewEquipmentStatBonuses()
	bonuses.Flat[character.PropMaxHP] = 5000
	server := &Server{}
	server.SetStatService(fakeStats{bonuses: bonuses})

	got := server.uppPayload(player)["hpMax"]

	want := character.BuildUPPPayloadWithEquipment(player, bonuses)["hpMax"]
	bare := character.BuildUPPPayload(player)["hpMax"]
	if got != want || got == bare {
		t.Fatalf("hpMax = %v, want %v with gear (without gear %v)", got, want, bare)
	}
}
