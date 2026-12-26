// Other players and the saver read a character while its owner plays. A map that is read and written at the
// same time stops the whole server, so the process data is never changed after it was handed out: every
// change goes into a copy that then takes its place.
package character

import "maps"

func (c *Character) EditProcessData(change func(data map[string]interface{})) {
	next := make(map[string]interface{}, len(c.PMProcessData)+1)
	maps.Copy(next, c.PMProcessData)
	change(next)
	c.PMProcessData = next
}

func (c *Character) SetProcessData(key string, value interface{}) {
	c.EditProcessData(func(data map[string]interface{}) { data[key] = value })
}
