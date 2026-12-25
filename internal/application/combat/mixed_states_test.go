package combat

import (
	"testing"

	"mcgame-server/internal/domain/combat"
)

func TestMixedStatesComeFromTheOriginalRows(t *testing.T) {
	getter := NewGamedataSkillAdapter(loadMatrixData(t))
	for id, want := range map[int]struct {
		states int
		rate   float64
	}{6712: {3, 10}, 6714: {3, 35}, 6720: {3, 65}, 6724: {4, 10}, 6750: {4, 30}, 60706: {3, 65}} {
		info := getter.GetSkillInfo(id)
		if info.Buff == nil || len(info.Buff.OneOf) != want.states {
			t.Fatalf("%d: buff = %+v", id, info.Buff)
		}
		for _, state := range info.Buff.OneOf {
			if state.Good || !state.Icon || state.Rate != want.rate || state.Rounds != 2 {
				t.Errorf("%d: state = %+v", id, state)
			}
		}
	}
	states := getter.GetSkillInfo(6714).Buff.OneOf
	if states[0].Status != combat.StatusDizzy || !states[1].HasDot() || len(states[2].Props) != 3 {
		t.Errorf("states = %+v %+v %+v", states[0], states[1], states[2])
	}
	if got := getter.GetSkillInfo(7046).Rule.RepeatOdds; got != 15 {
		t.Errorf("repeat odds = %v", got)
	}
}

func TestRepeatOddsAreReadFromTheText(t *testing.T) {
	for text, want := range map[string]float64{
		"gây 210% sát thương,\\n có 5% cơ hội thi triển kỹ năng lần nữa.": 5,
		"gây 210% sát thương": 0,
	} {
		if got := repeatOdds(text); got != want {
			t.Errorf("%q = %v, want %v", text, got, want)
		}
	}
}
