// Open-sourced by BaoLT

package item

import (
	"context"
	"testing"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
)

type fakeMedalExpGranter struct {
	fakeMedalGranter
	exp int
}

func (f *fakeMedalExpGranter) AddExp(ctx context.Context, charID int64, amount int) (int, error) {
	f.exp += amount
	return f.exp, nil
}

func TestPointItems_AllHaveABalance(t *testing.T) {
	for id, grant := range pointItems {
		char := &character.Character{ID: 1}
		result, err := grantPoints(char, grant)
		if err != nil {
			t.Fatalf("item %d: %v", id, err)
		}
		accessor, _ := character.LookupGameKVAccessor(grant.currency)
		if got := accessor.Get(char); got != grant.amount {
			t.Errorf("item %d: balance %d, want %d", id, got, grant.amount)
		}
		if result.GrantedCurrencies[0].ClientKey == "" {
			t.Errorf("item %d: no client key", id)
		}
	}
}

func TestPointItems_RepeatedUseAddsUp(t *testing.T) {
	granter := &fakeMedalExpGranter{}
	handler := &pointEffectHandler{service: &Service{medalGranter: granter}}
	char := &character.Character{ID: 1}
	tpl := &models.ItemTemplateTemplate{ID: 5114}
	merged := NewEffectResult()
	for i := 0; i < 3; i++ {
		step, err := handler.Apply(context.Background(), nil, char, &domainitem.Item{}, tpl)
		if err != nil {
			t.Fatal(err)
		}
		merged.absorb(step)
	}
	if len(merged.GrantedCurrencies) != 1 || merged.GrantedCurrencies[0].Delta != 375 || merged.GrantedCurrencies[0].Total != 375 {
		t.Fatalf("merged = %+v", merged.GrantedCurrencies)
	}
}
