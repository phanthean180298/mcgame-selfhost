package watch

import (
	"math/rand/v2"
	"testing"
	"time"
)

var start = time.Date(2026, 12, 26, 8, 0, 0, 0, time.UTC)

func played(minutes int, method string, pause func(r *rand.Rand) time.Duration) Window {
	r := rand.New(rand.NewPCG(1, 2))
	var rhythm Rhythm
	for at := start; at.Before(start.Add(time.Duration(minutes) * time.Minute)); at = at.Add(pause(r)) {
		rhythm.Note(method, at)
	}
	return rhythm.Take()
}

func spread(middle, share float64) func(r *rand.Rand) time.Duration {
	return func(r *rand.Rand) time.Duration {
		return time.Duration(middle * (1 + share*r.NormFloat64()) * float64(time.Second))
	}
}

func TestRhythm_AClickerIsSteady(t *testing.T) {
	for _, seconds := range []float64{0.5, 1.5, 5} {
		if got := played(5, "npcFuncClick", spread(seconds, 0.01)); !got.IsSteady() || got.Method != "npcFuncClick" {
			t.Errorf("every %.1f s: %+v", seconds, got)
		}
	}
}

func TestRhythm_AHandIsNotSteady(t *testing.T) {
	for _, share := range []float64{0.12, 0.25, 0.5} {
		if got := played(5, "npcFuncClick", spread(1.5, share)); got.IsSteady() || got.Pauses < fewestPauses {
			t.Errorf("spread %.2f: %+v", share, got)
		}
	}
}

func TestRhythm_TheAutoButtonIsNotSteady(t *testing.T) {
	step := func(r *rand.Rand) time.Duration {
		return 1300*time.Millisecond + time.Duration(250+r.IntN(450))*time.Millisecond + time.Duration(r.IntN(3000))*time.Millisecond
	}
	if got := played(5, "clickNpc", step); got.IsSteady() || got.Pauses < fewestPauses {
		t.Fatalf("%+v", got)
	}
}

func TestRhythm_CallsPacedByTheClientDoNotCount(t *testing.T) {
	for _, method := range []string{"udcr", "battleUpdateCmd", "newCook", "harvestMine"} {
		if got := played(5, method, spread(2, 0)); got.Calls != 0 || got.IsSteady() {
			t.Errorf("%s: %+v", method, got)
		}
	}
}

func TestRhythm_FewCallsProveNothing(t *testing.T) {
	if got := played(1, "clickNpc", spread(2, 0)); got.IsSteady() {
		t.Fatalf("%+v", got)
	}
}

func TestRhythm_TwoButtonsInTurnAreSteady(t *testing.T) {
	var rhythm Rhythm
	for i := range 200 {
		at := start.Add(time.Duration(i) * 1500 * time.Millisecond)
		rhythm.Note([]string{"clickNpc", "npcFuncClick"}[i%2], at)
	}
	if got := rhythm.Take(); !got.IsSteady() {
		t.Fatalf("%+v", got)
	}
}

func TestRhythm_FindsTheNewPace(t *testing.T) {
	var rhythm Rhythm
	at := start
	for i := range 200 {
		pause := time.Second
		if i >= 20 {
			pause = 2 * time.Second
		}
		at = at.Add(pause)
		rhythm.Note("clickNpc", at)
	}
	if got := rhythm.Take(); !got.IsSteady() {
		t.Fatalf("%+v", got)
	}
}

func TestRhythm_TakeStartsAnew(t *testing.T) {
	var rhythm Rhythm
	rhythm.Note("clickNpc", start)
	rhythm.Note("clickNpc", start.Add(time.Second))
	rhythm.Take()
	if got := rhythm.Take(); got != (Window{}) {
		t.Fatalf("%+v", got)
	}
}

func BenchmarkRhythm(b *testing.B) {
	var rhythm Rhythm
	methods := []string{"clickNpc", "npcFuncClick", "useItem", "udcr", "takeQuest", "finishQuest"}
	at := start
	b.ReportAllocs()
	for i := range b.N {
		at = at.Add(700 * time.Millisecond)
		rhythm.Note(methods[i%len(methods)], at)
	}
}
