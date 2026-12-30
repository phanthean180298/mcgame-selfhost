package activity

import (
	"context"
	"testing"

	appactivity "mcgame-server/internal/application/activity"
	domainactivity "mcgame-server/internal/domain/activity"
	"mcgame-server/internal/infrastructure/rtmp"
)

type bundleSwitch struct{ enabled bool }

func (s bundleSwitch) List(context.Context) ([]*domainactivity.ActivityConfig, error) {
	return nil, nil
}

func (s bundleSwitch) Get(_ context.Context, id int) (*domainactivity.ActivityConfig, error) {
	return &domainactivity.ActivityConfig{ID: id, Enable: s.enabled}, nil
}

func TestClosedBundlesAreNeitherShownNorSold(t *testing.T) {
	for _, open := range []bool{false, true} {
		handler, char, items := bundleShop(&bundleStates{}, 100000, 0)
		handler.SetStartedActivityService(appactivity.NewStartedActivityService(bundleSwitch{enabled: open}))
		shown, err := handler.GetSendCombineAct(&rtmp.RPCContext{Context: context.Background(), CharacterID: "3"}, nil)
		if err != nil {
			t.Fatal(err)
		}
		if got := len(shown.(map[string]interface{})) > 0; got != open {
			t.Fatalf("open %v, shown %v", open, shown)
		}
		bought := buyFirstBundle(t, handler)
		if (bought == 1) != open || (char.Gold < 100000) != open || (len(items.items) > 0) != open {
			t.Fatalf("open %v: bought %d, gold %d, items %d", open, bought, char.Gold, len(items.items))
		}
	}
}
