// The one rule for everything spent on a pet: a locked item, or Kim Phiếu, locks a free pet for good.
// Things that are free leave the pet as it was. A pet that comes out of an item takes over the item's lock; the
// context carries that lock from the opened item to the place where the pet is made.
package pet

import "context"

type sourceLockKey struct{}

func FromItem(ctx context.Context, itemLocked bool) context.Context {
	return context.WithValue(ctx, sourceLockKey{}, itemLocked)
}

func SourceLocked(ctx context.Context) bool {
	locked, _ := ctx.Value(sourceLockKey{}).(bool)
	return locked
}

func (p *Pet) LockBySpending(lockedSpent bool) bool {
	if !lockedSpent || p.IsBound() {
		return false
	}
	p.SetBinded(true)
	return true
}
