// A target 1 passive of the battle pet helps the owner, one with target 2 does not, a resting pet gives nothing.
package pet

import (
	"context"
	"encoding/json"
	"testing"

	"mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"
)

type fixedOwnerPassives map[int]float64

func (f fixedOwnerPassives) PetPassivePercents(context.Context, int64) map[int]float64 { return f }

func TestBattlePetPassivesReachTheOwner(t *testing.T) {
	service := suitTestService(t)
	for table, rows := range map[string][]string{
		models.TableSkill: {
			`{"id":1,"code_name":"A","kind":2,"type":11,"level":3,"target_type":1,"buff_id":1}`,
			`{"id":2,"code_name":"B","kind":2,"type":11,"level":3,"target_type":2,"buff_id":1}`,
		},
		models.TableBuff: {`{"id":1,"percent_flag":1,"prop1":4,"prop_num1":10}`},
	} {
		raw := make([]json.RawMessage, 0, len(rows))
		for _, row := range rows {
			raw = append(raw, json.RawMessage(row))
		}
		if err := service.gameDataManager.GetCache().LoadTable(table, raw); err != nil {
			t.Fatal(err)
		}
	}
	p := &domainpet.Pet{ID: 1, CharacterID: 1, Property: map[string]interface{}{"skill1": 1, "skill2": 2}}
	service.petRepo = &petGuardPetRepo{pets: map[int64]*domainpet.Pet{1: p}}
	for state, want := range map[int]float64{int(domainpet.PetStateBattle): 10, 3: 0} {
		p.Property["state"] = state
		got := service.AggregateCharacterStatBonuses(context.Background(), 1)
		if got.Percent[character.PropAttack] != want {
			t.Fatalf("state %d: %v, want %v", state, got.Percent, want)
		}
	}
}

func TestOwnerPassivesReachThePet(t *testing.T) {
	service := suitTestService(t)
	service.SetOwnerPassiveProvider(fixedOwnerPassives{4: 40, 58: 50})
	got := service.ownerPassiveBonuses(context.Background(), 1)
	if got.Scaled[4] != 40 || (got.Direct[58] != 50 && len(got.Named) == 0) {
		t.Fatalf("bonuses %+v", got)
	}
}
