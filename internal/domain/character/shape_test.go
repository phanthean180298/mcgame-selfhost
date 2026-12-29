package character

import (
	"strings"
	"testing"
	"time"
)

func TestShapeNote_TellsReasonAndEnd(t *testing.T) {
	now := time.Date(2026, 12, 29, 10, 0, 0, 0, time.UTC)
	end := time.Date(2026, 12, 30, 0, 0, 0, 0, time.UTC)
	for name, test := range map[string]struct {
		reason string
		at     time.Time
		want   []string
	}{
		"named":          {reason: "dùng Thẻ Bí Đỏ", at: now, want: []string{"do dùng Thẻ Bí Đỏ.", "00:00 ngày 30/12"}},
		"stored earlier": {at: now, want: []string{shapeReasonUnknown, "00:00 ngày 30/12"}},
		"over":           {reason: "x", at: end},
	} {
		t.Run(name, func(t *testing.T) {
			char := &Character{}
			char.SetPMTransform(7, end, test.reason)
			note := char.ShapeNote(test.at)
			if len(test.want) == 0 && note != "" {
				t.Fatalf("note %q", note)
			}
			for _, part := range test.want {
				if !strings.Contains(note, part) {
					t.Fatalf("%q misses %q", note, part)
				}
			}
		})
	}
	if note := (&Character{}).ShapeNote(now); note != "" {
		t.Fatalf("own figure told %q", note)
	}
}

func TestEndShape_TellsTheEndOnce(t *testing.T) {
	now := time.Date(2026, 12, 29, 10, 0, 0, 0, time.UTC)
	char := &Character{}
	char.SetPMTransform(7, now.Add(time.Hour), "x")
	for i, step := range []struct {
		at   time.Time
		want bool
	}{{now, false}, {now.Add(time.Hour), true}, {now.Add(time.Hour), false}} {
		if got := char.EndShape(step.at); got != step.want {
			t.Fatalf("step %d: %v", i, got)
		}
	}
}
