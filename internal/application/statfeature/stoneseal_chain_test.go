// The chain and counter of the seal pairs are far below one a hole, so they must be summed with their fraction.
package statfeature

import (
	"context"
	"math"
	"strconv"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata/models"
)

func fullSeals(t *testing.T, pieces, gem, seal int) domainchar.EquipmentStatBonuses {
	t.Helper()
	gems, data := map[string]interface{}{}, map[string]interface{}{}
	for hole := 1; hole <= sealHoles; hole++ {
		gems["t"+strconv.Itoa(hole)] = 100 + gem
		data["s"+strconv.Itoa(hole)] = 100 + seal
	}
	stones, worn := map[string]interface{}{}, []*domainitem.Item{}
	for slot := range pieces {
		stones[strconv.Itoa(slot+1)] = map[string]interface{}{"lvl": 5, "data": data}
		worn = append(worn, &domainitem.Item{SlotType: domainitem.SlotTypeEquipped, SlotIndex: slot, Properties: gems})
	}
	service := featureService(t, domainfeature.FeatureStoneSeal, map[string]interface{}{"stone": stones}, map[string][]map[string]interface{}{
		models.TableItemTemplate: {
			{"id": 100 + gem, "prop_type": gem, "propl_num": 1, "color": 4},
			{"id": 100 + seal, "prop_type": seal, "propl_num": 1, "color": 4},
		},
	})
	return service.EquippedBonuses(context.Background(), 1, worn)
}

func TestSealPairsKeepTheirFractionOfChain(t *testing.T) {
	for _, pieces := range []int{1, 11, 12} {
		bonuses := fullSeals(t, pieces, 1, 4)
		want := float64(pieces*sealHoles) * 2.88001 * 10 * stoneSealSuccinctConf[5] / sealValueScale
		if got := bonuses.Float[domainchar.PropCombo]; math.Abs(got-want) > 1e-9 {
			t.Fatalf("%d pieces: chain %v, want %v", pieces, got, want)
		}
		hero := &domainchar.Character{FinalCombo: 61}
		hero.ApplyEquipmentBonuses(bonuses)
		if math.Abs(hero.FinalCombo-61-want) > 1e-9 {
			t.Fatalf("%d pieces: character chain %v, want %v", pieces, hero.FinalCombo, 61+want)
		}
	}
}

func TestSealPairsKeepTheirFractionOfCounter(t *testing.T) {
	for low, row := range stoneSealConfExtraProperty {
		for high, entry := range row {
			if entry.N != 10 {
				continue
			}
			want := float64(sealHoles) * entry.V * 10 * stoneSealSuccinctConf[5] / sealValueScale
			got := fullSeals(t, 1, low, high).Float[domainchar.PropCounter]
			if want == 0 || math.Abs(got-want) > 1e-9 {
				t.Fatalf("pair %d and %d: counter %v, want %v", low, high, got, want)
			}
			return
		}
	}
	t.Fatal("no pair gives counter")
}
