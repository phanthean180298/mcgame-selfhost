// Color chosen for a pet in the dye room; it replaces the color of the creature.
package pet

import (
	"fmt"
	"time"
)

const dyeKey = "dye"

func (p *Pet) SetDye(color int64) {
	p.SetProperty(dyeKey, color)
	p.UpdatedAt = time.Now()
}

func (p *Pet) colorOr(creatureColor float64) string {
	if color, ok := p.Property[dyeKey]; ok {
		return fmt.Sprintf("%d", wireInt(color))
	}
	return fmt.Sprintf("%v", creatureColor)
}
