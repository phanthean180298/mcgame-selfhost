// Gathering tools lose a tenth of a point of durability per use, as the gathering panel says. The
// column holds whole points, so the exact amount lives in the endureLeft property and the column is
// rounded up: a tool counts as broken only when nothing is left.
package item

import (
	"fmt"
	"maps"
	"math"
	"strconv"
)

const endureLeftProperty = "endureLeft"

func (i *Item) EndureTenths() int {
	if i.Durability == nil {
		return 0
	}
	whole := *i.Durability * 10
	raw, ok := i.Properties[endureLeftProperty]
	if !ok || raw == nil {
		return whole
	}
	left, err := strconv.ParseFloat(fmt.Sprint(raw), 64)
	if err != nil {
		return whole
	}
	exact := int(math.Round(left * 10))
	if exact > whole || exact <= whole-10 {
		return whole
	}
	return exact
}

func (i *Item) WornBy(tenths int) *Item {
	left := max(0, i.EndureTenths()-tenths)
	durability := (left + 9) / 10
	worn := *i
	worn.Durability = &durability
	worn.Properties = maps.Clone(i.Properties)
	if worn.Properties == nil {
		worn.Properties = map[string]interface{}{}
	}
	worn.Properties[endureLeftProperty] = strconv.FormatFloat(float64(left)/10, 'f', -1, 64)
	return &worn
}
