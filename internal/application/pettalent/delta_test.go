// The client applies the removed part of a bag answer after the added part, so one slot must not be in both.
package pettalent

import "testing"

func TestDelta_SlotIsNeverInBothParts(t *testing.T) {
	svc := &Service{}
	for _, tc := range []struct {
		name  string
		had   int
		slot  int
		wantN int
	}{{"stack goes on", 5, 1, 4}, {"slot was emptied", 2, 2, 1}} {
		t.Run(tc.name, func(t *testing.T) {
			state := defaultState()
			state.Bag[1] = BagEntry{T: 265, N: tc.had}
			d := newDelta()
			svc.reduceBag(state, d, 1, 2)
			if err := svc.addStone(state, d, 265, 1); err != nil {
				t.Fatal(err)
			}
			if _, both := d.del[tc.slot]; both || d.add[tc.slot].N != tc.wantN || state.Bag[tc.slot].N != tc.wantN {
				t.Fatalf("add = %v, del = %v, bag = %v", d.add, d.del, state.Bag)
			}
		})
	}
}
