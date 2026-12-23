// Color the player chose in the dye room, a hue from 0 to 360.
package character

const (
	dyeKey     = "dye"
	DefaultDye = int64(1)
)

func (c *Character) Dye() int64 {
	switch color := c.PMProcessData[dyeKey].(type) {
	case float64:
		return int64(color)
	case int64:
		return color
	}
	return DefaultDye
}

func (c *Character) SetDye(color int64) {
	data := make(map[string]interface{}, len(c.PMProcessData)+1)
	for key, value := range c.PMProcessData {
		data[key] = value
	}
	data[dyeKey] = color
	c.PMProcessData = data
}
