package store

import (
	"encoding/json"
	"testing"

	domainfarm "mcgame-server/internal/domain/farm"
)

func TestDecodeLevelWeights(t *testing.T) {
	fallback := domainfarm.DefaultLevelWeights
	cases := map[string]domainfarm.LevelWeights{
		`[1,2,3,4,5,6]`:   {1, 2, 3, 4, 5, 6},
		`[1,2]`:           fallback,
		`[0,0,0,0,0,0]`:   fallback,
		`"words"`:         fallback,
		``:                fallback,
		`[1,2,3,4,5,-60]`: fallback,
	}
	for raw, want := range cases {
		if got := decodeLevelWeights(json.RawMessage(raw), fallback); got != want {
			t.Errorf("%s gave %v, want %v", raw, got, want)
		}
	}
}
