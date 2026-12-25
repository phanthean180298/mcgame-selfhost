// Going back to the own figure before a shape is over. The shape itself is stored by SetPMTransform.
package character

const shapeKey = "pm13Transform"

func (c *Character) ClearShape() {
	if c == nil {
		return
	}
	left := make(map[string]interface{}, len(c.PMProcessData))
	for key, value := range c.PMProcessData {
		if key != shapeKey {
			left[key] = value
		}
	}
	c.PMProcessData = left
}
