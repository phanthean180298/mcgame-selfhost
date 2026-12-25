// A refused use that has its own words for the player. The item stays in the bag and the text is shown.
package item

type UseRefusal string

func (r UseRefusal) Error() string { return string(r) }
