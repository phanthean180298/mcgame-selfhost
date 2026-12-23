// Open-sourced by BaoLT

package statfeature

import (
	"context"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

func featureService(t *testing.T, key string, state map[string]interface{}, tables map[string][]map[string]interface{}) *Service {
	t.Helper()
	service := NewService(&testRepository{characterState: []*domainfeature.CharacterFeatureState{{CharacterID: 1, FeatureKey: key, State: state}}}, zap.NewNop())
	service.SetGameDataManager(loadTestManager(t, tables))
	return service
}

func TestWornMedalsHelpTheirSide(t *testing.T) {
	state := map[string]interface{}{
		"bag": map[string]interface{}{
			"1001": map[string]interface{}{"t": 1}, "2001": map[string]interface{}{"t": 2}, "5": map[string]interface{}{"t": 2},
		},
		"petBuff": map[string]interface{}{"t": 3},
	}
	service := featureService(t, domainfeature.FeatureMedal, state, map[string][]map[string]interface{}{
		models.TableMedal: {
			{"id": 1, "prop_type": 1, "prop_val": 69300},
			{"id": 2, "prop_type": 63, "prop_val": 3000, "preflag": 1},
			{"id": 3, "prop_type": 1, "prop_val": 200, "preflag": 1},
		},
	})
	bonuses := domainchar.NewEquipmentStatBonuses()
	service.applyMedalBonus(&bonuses, state)
	if got := bonuses.Float[domainchar.PropFinalMagicBonus]; got != 30 || len(bonuses.Flat) != 0 {
		t.Fatalf("character medals = %+v", bonuses)
	}
	pet := service.MedalBonuses(context.Background(), 1)
	if pet.Direct[1] != 693 || pet.Scaled[1] != 2 {
		t.Fatalf("pet medals = %+v", pet)
	}
}

func TestSealStonesGiveTheirStats(t *testing.T) {
	state := map[string]interface{}{"stone": map[string]interface{}{"1": map[string]interface{}{
		"lvl": 1, "data": map[string]interface{}{"s1": 11, "s2": 11},
	}}}
	service := featureService(t, domainfeature.FeatureStoneSeal, state, map[string][]map[string]interface{}{
		models.TableItemTemplate: {
			{"id": 11, "prop_type": 1, "propl_num": 10, "color": 4},
			{"id": 65, "prop_type": 6, "propl_num": 10, "color": 4},
		},
	})
	weapon := &domainitem.Item{SlotType: domainitem.SlotTypeEquipped, SlotIndex: 0, Properties: map[string]interface{}{"t1": 65, "t2": 11}}
	bonuses := service.EquippedBonuses(context.Background(), 1, []*domainitem.Item{weapon})
	if got := bonuses.Flat[domainchar.PropStrength]; got != 10 {
		t.Fatalf("strength = %d, want 10: the same property twice gives nothing", got)
	}
	if got := bonuses.Flat[domainchar.PropAttack]; got != 4 {
		t.Fatalf("seal attack = %d, want 4 = 3960.01 x 10 / 10000", got)
	}
}

func TestPracticeRaisesTheBattlePet(t *testing.T) {
	service := featureService(t, domainfeature.FeaturePraBuff, map[string]interface{}{"petAttack": 30, "petDef": 30}, nil)
	pet := service.PracticeBonuses(context.Background(), 1)
	if pet.Scaled[4] != 35 || pet.Scaled[5] != 35 || pet.Named["finalPraDef"] != 20.26 {
		t.Fatalf("practice = %+v", pet)
	}
}
