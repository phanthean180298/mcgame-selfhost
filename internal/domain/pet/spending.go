// The one rule for everything spent on a pet: a locked item, or Kim Phiếu, locks a free pet for good.
// Things that are free leave the pet as it was.
package pet

func (p *Pet) LockBySpending(lockedSpent bool) bool {
	if !lockedSpent || p.IsBound() {
		return false
	}
	p.SetBinded(true)
	return true
}
