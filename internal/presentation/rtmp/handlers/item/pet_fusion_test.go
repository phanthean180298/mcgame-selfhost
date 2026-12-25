// Fusion: only a successful one passes the bound mark on, and the VIP bonus comes from the original table.
package item

import (
	"context"
	"encoding/json"
	"testing"
	"time"

	apppet "mcgame-server/internal/application/pet"
	domainchar "mcgame-server/internal/domain/character"
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"
	infrartmp "mcgame-server/internal/infrastructure/rtmp"

	"go.uber.org/zap/zaptest"
)

const purpleGrowRate = 1.8

type callbackRecorder struct {
	infrartmp.Transport
	methods map[string]int
}

func (r callbackRecorder) WriteCommand(_ context.Context, method string, _ []interface{}) error {
	r.methods[method]++
	return nil
}

func fusionPet(id int64, bound bool) *domainpet.Pet {
	p := &domainpet.Pet{ID: id, CharacterID: 1, TemplateID: 19, Level: 1, GrowRate: purpleGrowRate, Property: map[string]interface{}{}}
	p.SetBinded(bound)
	return p
}

func TestOnlyAWonFusionBindsTheMainPet(t *testing.T) {
	seen := map[bool]bool{}
	for range 300 {
		handler, ctx := buildItemTestHandler(t, &domainchar.Character{ID: 1})
		repo := newRecoverPetTestRepo(fusionPet(1, false), fusionPet(2, true), fusionPet(3, false), fusionPet(4, false), fusionPet(5, false))
		sent := callbackRecorder{methods: map[string]int{}}
		ctx.Connection.SetTransport(sent)
		handler.SetPetService(apppet.NewService(repo, zaptest.NewLogger(t)))

		answer, err := handler.fusePets(ctx, []interface{}{1.0, 2.0, 3.0, 4.0, 5.0})
		if err != nil {
			t.Fatal(err)
		}
		fields, ok := answer.(map[string]interface{})
		if !ok {
			t.Fatal("fusion refused")
		}
		won, _ := fields["flag"].(bool)
		if repo.pets[1].IsBound() != won || len(repo.pets) != 1 {
			t.Fatalf("won %v, bound %v, pets left %d", won, repo.pets[1].IsBound(), len(repo.pets))
		}
		if told := sent.methods["onUpdatePet"] == 1; told != won || sent.methods["onDelPet"] != 4 {
			t.Fatalf("won %v, callbacks %v", won, sent.methods)
		}
		seen[won] = true
		if len(seen) == 2 {
			return
		}
	}
	t.Fatalf("only one outcome seen: %v", seen)
}

func TestFusionBonusFollowsTheVIPTable(t *testing.T) {
	expires := time.Now().Add(time.Hour)
	right, err := json.Marshal(models.PmRightTemplate{ID: petFusionRightID, Value3: 1, Value9: 7})
	if err != nil {
		t.Fatal(err)
	}
	for vip, want := range map[int]int{0: 0, 1: 0, 2: 0, 3: 1, 9: 7} {
		handler, ctx := buildItemTestHandler(t, &domainchar.Character{ID: 1, VIPType: vip, VIPExpiresAt: &expires})
		if err := handler.gameData.GetCache().LoadTable(models.TablePmRight, []json.RawMessage{right}); err != nil {
			t.Fatal(err)
		}
		if got := handler.vipRightValue(ctx, 1, petFusionRightID); got != want {
			t.Fatalf("VIP %d gives %d, want %d", vip, got, want)
		}
	}
}
