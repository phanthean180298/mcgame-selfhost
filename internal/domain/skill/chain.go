// The three kinds of Marksman skills in the element chain, and what the MP left after paying must leave, divided by three, for
// each to light an element (reference folder of Phan, Combo_Xạ_Thủ part 1).
package skill

type ChainKind int

const (
	ChainNone ChainKind = iota
	ChainSingle
	ChainSmallGroup
	ChainLargeGroup
)

func (k ChainKind) Remainder() int {
	switch k {
	case ChainSingle:
		return 2
	case ChainSmallGroup:
		return 1
	default:
		return 0
	}
}
