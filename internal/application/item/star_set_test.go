package item

import (
	"testing"

	"mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
)

func TestStarSetFollowsTheLowestPiece(t *testing.T) {
	worn := func(lowest, pieces int) []*domainitem.Item {
		list := []*domainitem.Item{}
		for slot := range pieces {
			list = append(list, &domainitem.Item{SlotIndex: slot, StarLevel: 10})
		}
		list[0].StarLevel = lowest
		return append(list, &domainitem.Item{SlotIndex: 21, StarLevel: 0})
	}
	for _, tc := range []struct{ lowest, pieces, set, hp, attack int }{
		{7, makerSetRequiredSlots, 0, 0, 0},
		{8, makerSetRequiredSlots, 8, 10, 5},
		{9, makerSetRequiredSlots, 9, 20, 10},
		{10, makerSetRequiredSlots, 10, 30, 15},
		{10, makerSetRequiredSlots - 1, 0, 0, 0},
	} {
		set := starSetType(worn(tc.lowest, tc.pieces))
		hp, attack := character.StarSetBonuses(set)
		if set != tc.set || hp != tc.hp || attack != tc.attack {
			t.Errorf("lowest %d with %d pieces: set %d hp %d attack %d", tc.lowest, tc.pieces, set, hp, attack)
		}
	}
}

func TestEveryStatMessageTellsTheWholeSets(t *testing.T) {
	worn := []*domainitem.Item{}
	for slot := range makerSetRequiredSlots {
		worn = append(worn, &domainitem.Item{SlotIndex: slot, StarLevel: 10, ColorCode: 5, Properties: map[string]interface{}{"maker": "A", "q": 20}})
	}
	bonuses := character.NewEquipmentStatBonuses()
	(&Service{}).aggregateSetStats(worn, &bonuses)
	if hp, attack := bonuses.Percent[character.PropMaxHP], bonuses.Percent[character.PropAttack]; hp != 70 || attack != 35 {
		t.Errorf("hp %v attack %v, want 70 and 35", hp, attack)
	}
	char := &character.Character{ID: 1, Level: 1}
	for name, message := range map[string]map[string]interface{}{
		"experience": character.BuildUPPPayloadWithEquipment(char, bonuses),
		"refresh":    character.BuildStatRefreshUPPPayloadWithEquipment(char, bonuses),
	} {
		if message["makerActive"] != true || message["qualityType"] != 20 || message["starType"] != 10 {
			t.Errorf("%s: maker %v quality %v star %v", name, message["makerActive"], message["qualityType"], message["starType"])
		}
	}
}
