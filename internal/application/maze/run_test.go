// Open-sourced by BaoLT

// Board rules: steps, events, skips and the two ways a run ends.
package maze

import (
	"errors"
	"slices"
	"testing"
)

func always(n int) Roll { return func(limit int) int { return min(n, limit-1) } }

func TestNeighbours(t *testing.T) {
	cases := map[int][]int{0: {1, 6}, 5: {4, 11}, 7: {1, 6, 8, 13}, LastCell: {47, 52}}
	for cell, want := range cases {
		if got := Neighbours(cell); !slices.Equal(got, want) {
			t.Errorf("Neighbours(%d) = %v, want %v", cell, got, want)
		}
	}
}

func TestStepRules(t *testing.T) {
	run := Start(1)
	if _, err := run.Step(2, always(0)); !errors.Is(err, ErrTooFar) {
		t.Fatalf("far step: %v", err)
	}
	next, err := run.Step(1, always(0))
	if err != nil || next.Actions != StartActions-1 || next.Pending != EventJump || run.Visited[1] {
		t.Fatalf("step: %+v %v", next, err)
	}
	if _, err := next.Step(2, always(0)); !errors.Is(err, ErrPending) {
		t.Fatalf("step over an event: %v", err)
	}
	skipped, err := next.Skip()
	if err != nil || skipped.Skips != StartSkips-1 || skipped.Pending != EventNone {
		t.Fatalf("skip: %+v %v", skipped, err)
	}
	next.Pending = EventHeal
	if _, err := next.Skip(); !errors.Is(err, ErrCannotSkip) {
		t.Fatalf("skip of a good event: %v", err)
	}
}

func TestRunEnds(t *testing.T) {
	run := Start(1)
	run.Pending = EventStartOrEnd
	won, _, err := run.Confirm(always(1))
	if err != nil || !won.Finished || won.Cell != LastCell {
		t.Fatalf("jump to the end: %+v %v", won, err)
	}
	if _, err := won.Step(52, always(0)); !errors.Is(err, ErrNotRunning) {
		t.Fatalf("step after the end: %v", err)
	}
	run = Start(1)
	run.Actions, run.Pending = 2, EventLoseActions
	lost, _, err := run.Confirm(always(2))
	if err != nil || !lost.Failed || lost.Actions != 0 {
		t.Fatalf("out of actions: %+v %v", lost, err)
	}
	run = Start(1)
	run.Pending = EventBoss
	if open, event, err := run.Confirm(always(0)); err != nil || event != EventBoss || open.Pending != EventBoss {
		t.Fatalf("battle stays open until resolved: %+v %v", open, err)
	}
}

func TestDrawNeverGivesUnknownPrizes(t *testing.T) {
	for i := range 850 {
		if event := draw(func(int) int { return i }); event == EventShop || event == EventChest || event == EventNone {
			t.Fatalf("draw(%d) = %v", i, event)
		}
	}
}
