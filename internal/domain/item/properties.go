// The saver and players who look at someone's equipment read an item while its owner changes it. A map that is
// read and written at the same time stops the whole server, so the properties of an item are never changed
// after they were handed out: every change goes into a copy that then takes its place.
package item

import "maps"

func (i *Item) EditProperties(change func(properties map[string]interface{})) {
	next := make(map[string]interface{}, len(i.Properties)+1)
	maps.Copy(next, i.Properties)
	change(next)
	i.Properties = next
}

func (i *Item) SetProperty(key string, value interface{}) {
	i.EditProperties(func(properties map[string]interface{}) { properties[key] = value })
}
