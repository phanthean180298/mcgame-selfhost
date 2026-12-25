// Stars, fusion, washing, point reset and illusion follow the numbers shown by the client panel.
package pet

import "testing"

func workshopPet() *Pet {
	p := &Pet{
		AptStrength: 1000, AptAgility: 1000, AptStamina: 1000, AptIntelligence: 1000, AptEnergy: 1000, GrowRate: 1.5,
		Property:     map[string]interface{}{},
		CreatureData: map[string]interface{}{"id": "19", "classIds": "10", "classId": "5", "aptStrength": "1000"},
	}
	p.SetBinded(true)
	return p
}

func TestStarResult(t *testing.T) {
	p := workshopPet()
	for range 8 {
		p.StarResult(true, false, 5)
	}
	if p.UpgradeNum != 8 || p.GrowRateAdd != 0.4 {
		t.Fatalf("stars %d growth %v", p.UpgradeNum, p.GrowRateAdd)
	}
	p.StarResult(false, true, 5)
	if p.UpgradeNum != 8 {
		t.Fatal("blessing did not keep the stars")
	}
	p.StarResult(false, false, 5)
	if p.UpgradeNum != 0 || p.GrowRateAdd != 0 {
		t.Fatal("stars kept after a failure at eight")
	}
	p.UpgradeNum = 7
	p.StarResult(false, false, 5)
	if p.UpgradeNum != 7 {
		t.Fatal("stars lost below eight")
	}
	p.UpgradeNum = MaxPetStars
	if _, ok := p.StarOdds(false); ok {
		t.Fatal("star above the maximum")
	}
}

func TestFusionStaysInNextColor(t *testing.T) {
	for _, roll := range []float64{0, 0.5, 0.999} {
		p := workshopPet()
		before := p.Color()
		p.FuseUp(roll)
		if p.Color() != before+1 {
			t.Fatalf("roll %v gave growth %v", roll, p.GrowRate)
		}
	}
	if _, ok := FusionOdds(4, 0); ok {
		t.Fatal("orange pet fused")
	}
	if odds, _ := FusionOdds(3, 7); odds != 37 {
		t.Fatalf("vip odds %d", odds)
	}
	if odds, _ := FusionOdds(2, 7); odds != 50 {
		t.Fatalf("vip bonus given to a blue pet: %d", odds)
	}
	if odds, ok := SeniorOdds(2, 10); !ok || odds != 100 {
		t.Fatalf("senior odds %d", odds)
	}
	for _, count := range []int{3, 11} {
		if _, ok := SeniorOdds(2, count); ok {
			t.Fatalf("%d materials accepted", count)
		}
	}
}

func TestWashingNeverLowers(t *testing.T) {
	p := workshopPet()
	if _, after := p.WashGrowth(0); after >= 1.5 || p.GrowRate != 1.5 {
		t.Fatalf("growth %v after %v", p.GrowRate, after)
	}
	if p.WashGrowth(0.999); p.GrowRate != 1.6 || p.CanWashGrowth() {
		t.Fatalf("growth %v", p.GrowRate)
	}
	if _, after, ok := p.WashAptitude(1, false, 0); !ok || after != 800 || p.AptStrength != 1000 {
		t.Fatalf("aptitude %d after %d", p.AptStrength, after)
	}
	if _, after, _ := p.WashAptitude(1, true, 0); after != 1001 || p.AptStrength != 1001 {
		t.Fatalf("senior pill %d", after)
	}
	if p.WashAptitude(1, false, 0.9999); p.AptStrength != 1200 {
		t.Fatalf("highest %d", p.AptStrength)
	}
	if _, _, ok := p.WashAptitude(1, true, 0); ok {
		t.Fatal("washed above the maximum")
	}
	p.SetBinded(false)
	if _, _, ok := p.WashAptitude(2, true, 0); ok {
		t.Fatal("unbound pet washed")
	}
}

func TestResetPointsGivesAllBack(t *testing.T) {
	p := workshopPet()
	p.AttrPoints = 10
	p.AllocateAttributePoints(3, 2, 0, 0, 1)
	p.ResetPoints()
	if p.AttrPoints != 10 || p.AptStrengthEx != 0 || p.DistributedAttrPoints != 0 {
		t.Fatalf("points %d", p.AttrPoints)
	}
}

func TestIllusionWaitsForThePlayer(t *testing.T) {
	main, cost := workshopPet(), workshopPet()
	if _, ok := IllusionOdds(main, cost); ok {
		t.Fatal("blue pets accepted")
	}
	main.GrowRate, cost.GrowRate = 1.9, 2.4
	if odds, ok := IllusionOdds(main, cost); !ok || odds != 65 {
		t.Fatalf("odds %v", odds)
	}
	value := cost.IllusionValue(1, 0)
	if value != 250 {
		t.Fatalf("value %d", value)
	}
	main.DraftIllusion(1, value)
	if main.Illusion(1) != 0 {
		t.Fatal("illusion before it was kept")
	}
	if name, got, ok := main.TakeIllusion(); !ok || name != "aptStrengthEx" || got != 250 || main.ownAptitude(1) != 1250 {
		t.Fatalf("kept %s %d", name, got)
	}
	if _, _, ok := main.TakeIllusion(); ok {
		t.Fatal("illusion kept twice")
	}
}

func TestEquippedOrFightingPetIsNoMaterial(t *testing.T) {
	p := workshopPet()
	p.Property["state"] = 3
	if !p.CanBeMaterial() {
		t.Fatal("resting pet refused")
	}
	p.Property["equ2"] = float64(99)
	if p.CanBeMaterial() {
		t.Fatal("equipped pet accepted")
	}
	delete(p.Property, "equ2")
	p.SoulInfo = map[string]interface{}{"data": map[string]interface{}{"1": map[string]interface{}{"id": 5}}}
	if p.CanBeMaterial() {
		t.Fatal("pet with soul accepted")
	}
}
