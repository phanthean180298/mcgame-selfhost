// Set pieces can be neither bought with points nor traded three for one, as the panel offers only whole sets there.
package dress

import (
	"context"
	"encoding/json"
	"errors"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"

	"github.com/google/uuid"
)

func TestPiecesAreNotSoldOrTraded(t *testing.T) {
	const before = `{"book":{},"recipe":{"2001":6},"bag":{"crystal":0,"jewel":0},"extract":0,"score":300,"fakeDressId":0,"fakeFlyDressId":0}`
	char := domainchar.NewCharacter(uuid.New(), "tester", 1, 0)
	char.ID, char.DressInfo = 1010, before
	service := newDressTestService(t, char)
	if err := service.gameData.GetCache().LoadTable(models.TableRecipe, []json.RawMessage{
		json.RawMessage(`{"id":1001,"type":1,"is_open":1,"money":200}`),
		json.RawMessage(`{"id":2001,"type":2,"is_open":-1,"money":-1,"num":10,"product":1001}`),
	}); err != nil {
		t.Fatal(err)
	}
	ctx, pieces := context.Background(), []int64{2001, 2001, 2001}
	if _, _, err := service.ExchangeRecipe(ctx, char.ID, 2001); !errors.Is(err, ErrInvalidRecipe) {
		t.Fatalf("piece sold: %v", err)
	}
	if _, _, err := service.TransformRecipe(ctx, char.ID, pieces); !errors.Is(err, ErrInvalidRecipe) {
		t.Fatalf("pieces traded: %v", err)
	}
	if _, _, err := service.TransformAllRecipe(ctx, char.ID, pieces); !errors.Is(err, ErrInvalidRecipe) {
		t.Fatalf("pieces traded in bulk: %v", err)
	}
	if char.DressInfo != before {
		t.Fatalf("refusal changed the wardrobe: %s", char.DressInfo)
	}
	if _, spend, err := service.ExchangeRecipe(ctx, char.ID, 1001); err != nil || len(spend.Points) != 1 || spend.Points[0].Amount != 200 {
		t.Fatalf("set not sold at its price: %+v %v", spend, err)
	}
}
