// A dyed pet shows its own color, also after the property came back from the database as a float.
package pet

import "testing"

func TestDyeReplacesCreatureColor(t *testing.T) {
	p := &Pet{}
	if got := p.colorOr(7); got != "7" {
		t.Fatalf("creature color %s", got)
	}
	p.SetDye(120)
	if got := p.colorOr(7); got != "120" {
		t.Fatalf("dyed %s", got)
	}
	p.Property[dyeKey] = float64(45)
	if got := p.colorOr(7); got != "45" {
		t.Fatalf("loaded %s", got)
	}
}
