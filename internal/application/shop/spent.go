// What a purchase leaves of a point currency, so the client can show the true balance.
// Point currency ids overlap the silver and gold ids 1 to 4, so balances are kept by client key.
package shop

import "mcgame-server/internal/domain/character"

func pointBalance(char *character.Character, currencyType int) int64 {
	if accessor, ok := character.LookupGameKVAccessor(currencyType); ok {
		return accessor.Get(char)
	}
	return 0
}

func (r *BuyResult) recordPoints(char *character.Character, currencyType int) {
	accessor, ok := character.LookupGameKVAccessor(currencyType)
	if !ok {
		return
	}
	if r.PointBalances == nil {
		r.PointBalances = make(map[string]int64, 2)
		r.CurrencyLabel = accessor.Descriptor.Label
	}
	r.PointBalances[accessor.Descriptor.ClientKey] = accessor.Get(char)
}
