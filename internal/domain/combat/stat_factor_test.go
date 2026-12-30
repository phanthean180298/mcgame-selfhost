package combat

import (
	"testing"

	"mcgame-server/internal/domain/stats"
)

func held(changes ...BuffProp) []timedBuff {
	return []timedBuff{{rule: &BuffRule{ID: 1, Props: changes}, share: 1, until: 9}}
}

func TestStatesAddToTheOutsidePercent(t *testing.T) {
	speed := func(size float64, flat bool) BuffProp { return BuffProp{Prop: stats.PropSpeed, Size: size, Flat: flat} }
	for name, c := range map[string]struct {
		outside float64
		now     int
		held    []timedBuff
		want    int
	}{
		"the example of the folder":          {10, 3300, held(speed(100, false)), 6300},
		"a plain number counts the factor":   {10, 3300, held(speed(240, true)), 3564},
		"plain number and percent":           {10, 3300, held(speed(240, true), speed(100, false)), 6804},
		"two states add":                     {10, 3300, held(speed(100, false), speed(50, false)), 7800},
		"a lowering state takes of the root": {200, 9000, held(speed(-50, false)), 7500},
		"nothing from outside":               {0, 1000, held(speed(-50, false)), 500},
		"never below nothing":                {0, 1000, held(speed(-150, false)), 0},
	} {
		t.Run(name, func(t *testing.T) {
			p := &Participant{Speed: c.now, timedBuffs: c.held, OutsidePercent: map[stats.PropID]float64{stats.PropSpeed: c.outside}}
			if got := p.timedView().Speed; got != c.want || p.Speed != c.now {
				t.Fatalf("speed %d (own %d), want %d (%d)", got, p.Speed, c.want, c.now)
			}
		})
	}
}

func TestRoundBuffsShareTheFactor(t *testing.T) {
	p := &Participant{Attack: 3300, OutsidePercent: map[stats.PropID]float64{stats.PropPhysAtk: 10}, timedBuffs: held(BuffProp{Prop: stats.PropPhysAtk, Size: 40})}
	p.EffStats = stats.NewEffectiveStats()
	p.EffStats.Set(stats.PropPhysAtk, 3300)
	p.RoundBuffs = []RoundBuff{{Cycle: 2, Rounds: 1, Prop: stats.PropPhysAtk, Percent: 50}}
	for round, want := range map[int][2]int{1: {4800, 6000}, 2: {3300, 4500}} {
		p.applyRoundBuffs(round)
		if p.Attack != want[0] || p.timedView().Attack != want[1] {
			t.Errorf("round %d: %d and %d with the state, want %v", round, p.Attack, p.timedView().Attack, want)
		}
	}
}
