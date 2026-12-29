package gamedata

import (
	"context"
	"testing"

	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/infrastructure/rtmp"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type onePet struct{ pet *domainpet.Pet }

func (o onePet) ViewPet(_ context.Context, id int64) (*domainpet.Pet, error) {
	if o.pet.ID != id {
		return nil, pkgerrors.ErrNotFound
	}
	return o.pet, nil
}

func TestPetOfAnotherIsShownWithItsFinishedNumbers(t *testing.T) {
	h := &Handler{logger: zap.NewNop(), pets: onePet{&domainpet.Pet{ID: 57, CharacterID: 1, Name: "Tuyết Hồ", Life: 10000}}}
	ask := func(character string, table, id int) map[string]interface{} {
		return h.petOfAnother(&rtmp.RPCContext{Context: context.Background(), CharacterID: character}, table, id)
	}

	shown := ask("2", petTable, 57)
	data, _ := shown["data"].(map[string]interface{})
	if data["petName"] != "Tuyết Hồ" || data["life"] != "10000" || shown["index"] != 57 {
		t.Fatalf("shown = %v", shown)
	}
	for name, got := range map[string]map[string]interface{}{"own": ask("1", petTable, 57), "gone": ask("2", petTable, 58), "other table": ask("2", 12, 57)} {
		if got != nil {
			t.Errorf("%s pet: %v, want the usual answer", name, got)
		}
	}
}
