// Vigor (sức lực) pays for planting, fishing and gathering. It is not the battle SP.
// The maximum is the database default; the original gives no formula for it.
package character

const DefaultMaxVigor = 100

func (c *Character) HasVigor(cost int) bool {
	return c != nil && cost > 0 && c.Vigor >= cost
}

func (c *Character) SpendVigor(cost int) bool {
	if !c.HasVigor(cost) {
		return false
	}
	c.Vigor -= cost
	return true
}
