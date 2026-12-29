package guild

import (
	"testing"

	domainguild "mcgame-server/internal/domain/guild"
	"mcgame-server/internal/infrastructure/config/store"

	"go.uber.org/zap"
)

func TestMaterialGiftCountsByColour(t *testing.T) {
	for name, tc := range map[string]struct {
		template, kind, color, count int
		material, stored             int
		points                       int64
	}{
		"general of level 4": {16, 6, 2, 3, domainguild.MaterialGeneral, 12, 600},
		"general of level 6": {27, 6, 4, 1, domainguild.MaterialGeneral, 128, 6400},
		"rare of level 5":    {24, 6, 3, 1, domainguild.MaterialRare, 30, 3037},
		"special":            {2039, 5, 0, 7, domainguild.MaterialSpecial, 7, 700},
	} {
		gift, err := materialGift(tc.template, tc.kind, tc.color, tc.count)
		if err != nil || gift.TemplateID != tc.material || gift.Count != tc.stored || gift.Points != tc.points || gift.ItemCount != tc.count {
			t.Errorf("%s: %+v %v", name, gift, err)
		}
	}
}

func TestMaterialGiftRefuses(t *testing.T) {
	for name, tc := range map[string]struct {
		template, kind, color, count int
		want                         error
	}{
		"level 3":          {16, 6, 1, 5, errPoorMaterial},
		"other kind":       {16, 1, 4, 5, errNoMaterial},
		"unknown material": {9999, 6, 4, 5, errNoMaterial},
		"nothing":          {16, 6, 4, 0, errMaterialCount},
		"negative":         {2039, 5, 0, -4, errMaterialCount},
	} {
		if gift, err := materialGift(tc.template, tc.kind, tc.color, tc.count); err != tc.want {
			t.Errorf("%s: %+v %v", name, gift, err)
		}
	}
}

func TestMaterialsStayOutUntilSwitchedOn(t *testing.T) {
	handler := NewHandler(zap.NewNop())
	if handler.takesMaterials() {
		t.Fatal("open without settings")
	}
	handler.SetFeatures((&store.Store{}).FeatureEnabled)
	if handler.takesMaterials() {
		t.Fatal("open although nobody switched it on")
	}
	handler.SetFeatures(func(name string) bool { return name == materialFeature })
	if !handler.takesMaterials() {
		t.Fatal("still shut after the switch")
	}
}
