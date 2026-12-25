// The three kinds of Marksman skills in the element chain, and the remainder of the MP that lights an element for each.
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
