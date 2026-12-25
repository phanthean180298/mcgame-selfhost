package main

import (
	"strconv"
	"testing"

	domainpet "mcgame-server/internal/domain/pet"
)

func TestBirthSkillsTakeFreeSlotsBeforeSpareBooks(t *testing.T) {
	full := func(change map[int]int) *domainpet.Pet {
		p := &domainpet.Pet{Property: map[string]interface{}{}}
		for slot := 1; slot <= domainpet.TotalPetSkillSlots; slot++ {
			p.Property["skill"+strconv.Itoa(slot)] = 9000 + slot
		}
		for slot, id := range change {
			p.Property["skill"+strconv.Itoa(slot)] = id
		}
		return p
	}
	cases := []struct {
		name   string
		change map[int]int
		want   int
	}{
		{"free slot first", map[int]int{4: 4727, 14: 0}, 14},
		{"locked slot is not free", map[int]int{14: -1}, 0},
		{"first spare book", map[int]int{4: 5538, 7: 4727}, 7},
		{"second spare book", map[int]int{4: 5538}, 4},
		{"nothing to replace", nil, 0},
	}
	for _, tc := range cases {
		if got := birthSlot(full(tc.change)); got != tc.want {
			t.Errorf("%s: slot %d, want %d", tc.name, got, tc.want)
		}
	}
}
