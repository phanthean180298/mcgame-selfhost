// Reads one named property of a pet as a number, whatever form it was stored in.
package pet

func (p *Pet) PropertyNumber(name string) float64 {
	if p == nil {
		return 0
	}
	return petStatNumberValue(p.Property[name])
}
