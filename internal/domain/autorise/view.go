// What one more try of a feature that takes gold would cost right now, read without changing anything.
// Level and Most count what the player sees rising. Price is the gold the next try takes, 0 when the bag pays all of it.
// Purse is the gold that try may take from. Mark changes with every try that went through, won or lost, so a refused
// try can be told from a lost one.
package autorise

type View struct {
	Level int
	Most  int
	Price int64
	Purse int64
	Mark  string
}

func (v View) Done() bool {
	return v.Level >= v.Most
}
