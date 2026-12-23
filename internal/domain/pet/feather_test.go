// Stages roll over into the next round, failures fall to a checkpoint, and aptitude follows the stage.
package pet

import "testing"

func TestFeatherStages(t *testing.T) {
	if got := (FeatherStage{0, 8}).Next(); got != (FeatherStage{1, 0}) {
		t.Fatalf("round change: %+v", got)
	}
	if got := (FeatherStage{2, 8}).Next(); got != (FeatherStage{2, 9}) || !got.Last() || got.Next() != got {
		t.Fatalf("last stage: %+v", got)
	}
	if got := (FeatherStage{0, 1}).NextCheckpoint(); got != (FeatherStage{0, 3}) {
		t.Fatalf("gold step: %+v", got)
	}
	if got := (FeatherStage{0, 7}).NextCheckpoint(); got != (FeatherStage{1, 0}) {
		t.Fatalf("gold round change: %+v", got)
	}
	if got := (FeatherStage{1, 5}).Failed(false); got != (FeatherStage{1, 3}) {
		t.Fatalf("failure: %+v", got)
	}
	if got := (FeatherStage{1, 5}).Failed(true); got != (FeatherStage{1, 5}) {
		t.Fatalf("protected failure: %+v", got)
	}
}

func TestFeatherAptitudeNeedsEvolution(t *testing.T) {
	p := &Pet{TemplateID: 1407}
	if p.featherAptitude() != [5]float64{} {
		t.Fatal("aptitude without evolution")
	}
	p.SetFeather(FeatherStage{2, 9})
	if got := p.featherAptitude(); got[0] != 1614 || got[4] != 1973 {
		t.Fatalf("aptitude %v", got)
	}
}
