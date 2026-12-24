// The direction talisman is only spent on a fuse that succeeds.
package pettalent

import (
	"context"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainfeature "mcgame-server/internal/domain/statfeature"
)

func TestUpTalentStone_FullBagKeepsTheTalisman(t *testing.T) {
	svc, _, items := newSvc(&domainchar.Character{ID: 1}, newFakeGameData(gradePool(44, map[int]int{265: 1})...))
	items.items[9] = &domainitem.Item{ID: 9, TemplateID: directionItemID, StackCount: 3}
	bag := map[string]interface{}{}
	for slot := 1; slot <= maxBagSlot; slot++ {
		bag[itoa(slot)] = map[string]interface{}{"t": 265, "n": 9}
	}
	svc.featureRepo.(*fakeFeatureRepo).charStates[1] = []*domainfeature.CharacterFeatureState{{
		CharacterID: 1, FeatureKey: featureKey, State: map[string]interface{}{"b": bag},
	}}
	if _, err := svc.UpTalentStone(context.Background(), 1, "1|1|1|1|1", "265|265|265|265|265", true); err == nil {
		t.Fatal("a full bag must refuse the fuse")
	}
	if spent := items.consumed[directionItemID]; spent != 0 {
		t.Fatalf("%d talismans spent on a refused fuse", spent)
	}
	delete(bag, "2")
	if _, err := svc.UpTalentStone(context.Background(), 1, "1|1|1|1|1", "265|265|265|265|265", true); err != nil {
		t.Fatal(err)
	}
	if spent := items.consumed[directionItemID]; spent != 1 {
		t.Fatalf("%d talismans spent, want 1", spent)
	}
}
