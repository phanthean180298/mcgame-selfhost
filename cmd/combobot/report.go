// Sums the casts up: signs that differ from the rule, the longest chains, and what a blow is worth for each share of the attack.
// The middle value of the blows without a match is one; a match has to be 2.2 times as much, or 3 times when both are critical.
package main

import (
	"fmt"
	"slices"
)

type kindOfBlow struct{ matched, critical bool }

func middle(values []float64) float64 {
	if len(values) == 0 {
		return 0
	}
	slices.Sort(values)
	return values[len(values)/2]
}

func (d *duel) report() {
	faults, lit, hidden, run, longest := 0, 0, 0, 0, 0
	worth := map[kindOfBlow][]float64{}
	for _, r := range d.records {
		if r.Fault != "" {
			faults++
			fmt.Printf("FAULT %s round %d %s %d: %s\n", r.Fight, r.Round, r.Skill, r.Level, r.Fault)
		}
		if r.Lit {
			lit++
		} else if r.Waits > 0 {
			hidden++
		}
		if !r.Matched {
			run = 0
		} else if run++; run > longest {
			longest = run
		}
		if r.Damage > 0 {
			k := kindOfBlow{r.Matched, r.Critical}
			worth[k] = append(worth[k], float64(r.Damage)/float64(r.Share))
		}
	}
	fmt.Printf("%d casts, %d faults, %d lit, %d hidden, longest chain %d matches\n", len(d.records), faults, lit, hidden, longest)
	for _, k := range []kindOfBlow{{false, false}, {true, false}, {false, true}, {true, true}} {
		if v := worth[k]; len(v) > 0 {
			m := middle(v)
			fmt.Printf("matched %v critical %v: %d blows, middle %.3f, from %.3f to %.3f\n", k.matched, k.critical, len(v), m, v[0], v[len(v)-1])
		}
	}
}
