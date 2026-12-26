// A pet is read by several players at once: its owner, who sees it on the map and the saver. A map that is read
// and written at the same time stops the whole server, so the property map of a pet is never changed after it
// was handed out. Every change goes into a copy that then takes its place.
package pet

import "maps"

func (p *Pet) EditProperty(change func(property map[string]interface{})) {
	next := make(map[string]interface{}, len(p.Property)+1)
	maps.Copy(next, p.Property)
	change(next)
	p.Property = next
}

func (p *Pet) SetProperty(key string, value interface{}) {
	p.EditProperty(func(property map[string]interface{}) { property[key] = value })
}

func (p *Pet) RecalculateStats() {
	work := *p
	work.EditProperty(func(map[string]interface{}) {})
	work.recalculateStats()
	p.MaxHP, p.MaxMP = work.MaxHP, work.MaxMP
	p.CurrentHP, p.CurrentMP = work.CurrentHP, work.CurrentMP
	p.Property = work.Property
}
