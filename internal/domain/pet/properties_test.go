package pet

import (
	"maps"
	"reflect"
	"testing"
)

func TestHandedOutPropertiesNeverChange(t *testing.T) {
	changes := map[string]func(*Pet){
		"stats":       func(p *Pet) { p.RecalculateStats() },
		"binding":     func(p *Pet) { p.SetBinded(true) },
		"state":       func(p *Pet) { p.SetClientState(1) },
		"dye":         func(p *Pet) { p.SetDye(7) },
		"feather":     func(p *Pet) { p.SetFeather(FeatherStage{Round: 1}) },
		"skill":       func(p *Pet) { p.LearnSkill(5) },
		"cultivation": func(p *Pet) { p.SetCultivation(1, 2) },
		"draft":       func(p *Pet) { p.DraftIllusion(1, 9) },
		"illusion":    func(p *Pet) { p.TakeIllusion() },
		"drop":        func(p *Pet) { p.DropIllusionDraft() },
	}
	for name, change := range changes {
		t.Run(name, func(t *testing.T) {
			p := &Pet{Level: 10, Property: map[string]interface{}{illusionDraftKey: map[string]interface{}{"type": 1, "value": 3}}}
			seen := p.Property
			before := maps.Clone(seen)
			change(p)
			if !reflect.DeepEqual(seen, before) {
				t.Fatalf("the map somebody else reads was changed: %v", seen)
			}
			if reflect.DeepEqual(p.Property, before) {
				t.Fatal("the change is not in the pet")
			}
		})
	}
}
