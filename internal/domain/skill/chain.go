// The three kinds of Marksman skills in the element chain.
package skill

type ChainKind int

const (
	ChainNone ChainKind = iota
	ChainSingle
	ChainSmallGroup
	ChainLargeGroup
)
