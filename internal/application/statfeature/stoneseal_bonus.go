// Open-sourced by BaoLT

// What the stone seals give. Every stone in a seal hole gives its own property like a
// socketed gem, except when the gem in the same hole of the equipment has the same
// property (the client shows 0, "giảm"). Each pair of different properties also gives
// the seal property of the add block, which the panel divides by 10000. These
// are small (0.067 chain a hole), so they are summed over all holes before any rounding, and chain and
// counter keep their fraction.
package statfeature

import (
	"context"
	"strconv"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/magicweapon"
	domainfeature "mcgame-server/internal/domain/statfeature"
)

const (
	sealHoles      = 10
	sealValueScale = 10000
)

func (s *Service) EquippedBonuses(ctx context.Context, charID int64, equipment []*domainitem.Item) domainchar.EquipmentStatBonuses {
	bonuses := domainchar.NewEquipmentStatBonuses()
	if s == nil || s.gameDataManager == nil {
		return bonuses
	}
	state, err := s.growthState(ctx, charID, domainfeature.FeatureStoneSeal)
	if err != nil || len(state) == 0 {
		return bonuses
	}
	equipped := buildEquippedItemsByEquipSid(equipment)
	for sid, item := range equipped {
		data := stateValueAsMap(stateValueAsMap(stateValueAsMap(state, "stone"), strconv.Itoa(sid)), "data")
		for hole := 1; hole <= sealHoles; hole++ {
			s.addSealStone(&bonuses, data["s"+strconv.Itoa(hole)], item.Properties[magicweapon.TSlotKey(hole)])
		}
	}
	pairSums := map[int]float64{}
	for _, holes := range computeStoneSealAddBlock(state, equipped, s.gameDataManager) {
		pairs, _ := holes.(map[string]interface{})
		for _, raw := range pairs {
			pair, _ := raw.(map[string]interface{})
			prop, _ := intValue(pair["t"])
			value, _ := floatValue(pair["n"])
			pairSums[prop] += value
		}
	}
	for prop, value := range pairSums {
		addSealPairs(&bonuses, prop, value/sealValueScale)
	}
	return bonuses
}

func addSealPairs(bonuses *domainchar.EquipmentStatBonuses, prop int, value float64) {
	stat := domainchar.NormalizeCharacterPropType(prop)
	if stat == domainchar.PropCombo || stat == domainchar.PropCounter {
		bonuses.AddFloat(stat, value)
		return
	}
	applyCharacterPropBonus(bonuses, prop, value)
}

func (s *Service) addSealStone(bonuses *domainchar.EquipmentStatBonuses, rawStone, rawGem interface{}) {
	stoneID, _ := intValue(rawStone)
	stone := s.gameDataManager.GetItem(stoneID)
	if stone == nil {
		return
	}
	gemID, _ := intValue(rawGem)
	if gem := s.gameDataManager.GetItem(gemID); gem != nil && gem.PropType == stone.PropType {
		return
	}
	bonuses.AddGem(int(stone.PropType), stone.ProplNum)
}
