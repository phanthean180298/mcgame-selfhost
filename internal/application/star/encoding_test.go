package star

import (
	"encoding/json"
	"testing"
)

func TestAStarAtRestIsSentAsMinusOne(t *testing.T) {
	state := StarsState{1: {Type: 1, Tid: 1, Level: 1, Addition: 1}, 2: {Type: 2, FinishDate: 5000, Addition: 1}}
	wire := StateToWire(state)
	for star, want := range map[string]int64{"1": -1, "2": 5000} {
		if got := wire[star].(map[string]interface{})["finishDate"]; got != want {
			t.Fatalf("star %s: finishDate %v, want %d", star, got, want)
		}
	}
	if saved := encodeState(state)["1"].(map[string]interface{})["finishDate"]; saved != int64(0) {
		t.Fatalf("saved finishDate %v, want 0", saved)
	}
	var login struct {
		Stars map[string]struct {
			FinishDate int64 `json:"finishDate"`
		} `json:"stars"`
	}
	if err := json.Unmarshal([]byte(StarFlagLoginJSON(state, nil)), &login); err != nil {
		t.Fatal(err)
	}
	if login.Stars["1"].FinishDate != -1 || login.Stars["2"].FinishDate != 5000 {
		t.Fatalf("login %+v", login)
	}
}
