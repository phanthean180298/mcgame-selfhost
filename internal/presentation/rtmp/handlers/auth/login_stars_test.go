package auth

import (
	"testing"

	appstar "mcgame-server/internal/application/star"
)

func TestStarsAtLoginReplaceTheSavedForm(t *testing.T) {
	saved := map[string]interface{}{"1": map[string]interface{}{"tid": 1, "finishDate": 0}}
	payload := map[string]interface{}{"starsData": saved}
	cData := map[string]interface{}{"starsData": saved}

	applyStarsLogin(payload, cData, appstar.StarsState{1: {Type: 1, Tid: 1, Level: 1, Addition: 1}})

	for name, target := range map[string]map[string]interface{}{"payload": payload, "cData": cData} {
		star := target["starsData"].(map[string]interface{})["1"].(map[string]interface{})
		if star["finishDate"] != int64(-1) {
			t.Fatalf("%s: finishDate %v, want -1", name, star["finishDate"])
		}
	}
}

func TestStarsAtLoginKeepTheSavedFormWithoutState(t *testing.T) {
	payload := map[string]interface{}{"starsData": "saved"}
	applyStarsLogin(payload, map[string]interface{}{}, nil)
	if payload["starsData"] != "saved" {
		t.Fatalf("starsData %v, want it untouched", payload["starsData"])
	}
}
