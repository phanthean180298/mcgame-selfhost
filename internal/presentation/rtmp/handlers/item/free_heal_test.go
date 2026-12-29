// The free healing outside a battle fills what is missing, never lowers a number, and leaves a fallen character down.
package item

import (
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"
)

func TestFillCharacter(t *testing.T) {
	cases := map[string]struct {
		hp, mp, wantHP, wantMP int
		changed                bool
	}{
		"wounded":      {hp: 7, mp: 2, wantHP: 100, wantMP: 50, changed: true},
		"only mana":    {hp: 100, mp: 2, wantHP: 100, wantMP: 50, changed: true},
		"already full": {hp: 100, mp: 50, wantHP: 100, wantMP: 50},
		"above full":   {hp: 120, mp: 2, wantHP: 120, wantMP: 50, changed: true},
		"fallen":       {hp: 0, mp: 2, wantHP: 0, wantMP: 2},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			char := &domainchar.Character{CurrentHP: tc.hp, CurrentMP: tc.mp}
			if changed := fillCharacter(char, 100, 50); changed != tc.changed || char.CurrentHP != tc.wantHP || char.CurrentMP != tc.wantMP {
				t.Fatalf("changed %v, %d hp, %d mp", changed, char.CurrentHP, char.CurrentMP)
			}
		})
	}
}

func TestFillPet(t *testing.T) {
	pet := &domainpet.Pet{MaxHP: 100, MaxMP: 50, CurrentHP: 0, CurrentMP: 9}
	if !fillPet(pet) || pet.CurrentHP != 100 || pet.CurrentMP != 50 {
		t.Fatalf("pet has %d hp, %d mp", pet.CurrentHP, pet.CurrentMP)
	}
	if fillPet(pet) || fillPet(nil) {
		t.Fatal("a full pet or no pet needs no saving")
	}
}

func TestFreeHealIsRefusedInABattle(t *testing.T) {
	connection := &rtmp.Connection{}
	connection.SetBattleID("battle")
	_, err := (&Handler{}).UseBloodBag(&rtmp.RPCContext{CharacterID: "7", Connection: connection}, nil)
	if !pkgerrors.Is(err, pkgerrors.ErrInBattle) {
		t.Fatalf("error = %v, want ErrInBattle", err)
	}
}
