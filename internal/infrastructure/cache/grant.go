// Grant gives currency and items to an online player exactly when the database accepted them.
//
// The player's save is locked and flushed, bag slots are chosen, store writes everything in one
// transaction and fills in the item ids, then memory gets the same change. When store refuses,
// memory is untouched. The write does not stop halfway when the player disconnects.
package cache

import (
	"context"
	"time"

	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
)

const grantTimeout = 10 * time.Second

func (c *PlayerCache) Grant(ctx context.Context, assets grant.Assets, store grant.StoreFunc) (*grant.Outcome, error) {
	if assets.Money < 0 || assets.Gold < 0 {
		return nil, grant.ErrInvalid
	}
	data := c.GetPlayer(assets.CharacterID)
	if data == nil {
		return nil, grant.ErrOffline
	}
	data.saveMu.Lock()
	defer data.saveMu.Unlock()
	if c.GetPlayer(assets.CharacterID) != data {
		return nil, grant.ErrOffline
	}

	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), grantTimeout)
	defer cancel()
	if err := c.persistLocked(ctx, data); err != nil {
		return nil, err
	}
	placed, err := data.placeInBag(assets.Items)
	if err != nil {
		return nil, err
	}
	if err := store(ctx, placed); err != nil {
		return nil, err
	}

	received := data.receiveGrant(placed, assets.Money, assets.Gold)
	if c.warmLoader != nil {
		for _, it := range received {
			_ = c.warmLoader.UpdateItem(ctx, assets.CharacterID, it.ID, it.SlotType, it.SlotIndex)
		}
	}
	wallet := data.tradeCurrency()
	return &grant.Outcome{Items: received, Money: wallet.Money, Gold: wallet.Gold}, nil
}

func (p *PlayerData) placeInBag(items []*item.Item) ([]*item.Item, error) {
	p.mu.RLock()
	defer p.mu.RUnlock()

	if p.Character == nil {
		return nil, grant.ErrOffline
	}
	free := p.freeBagSlots()
	if len(free) < len(items) {
		return nil, grant.ErrBagFull
	}
	placed := make([]*item.Item, 0, len(items))
	for i, source := range items {
		it := copyOf(source)
		it.CharacterID = p.CharacterID
		it.SlotType = item.SlotTypeBag
		it.SlotIndex = free[i]
		placed = append(placed, it)
	}
	return placed, nil
}

func (p *PlayerData) receiveGrant(items []*item.Item, money int64, gold int64) []*item.Item {
	moves := make([]TradeItemMove, 0, len(items))
	for _, it := range items {
		moves = append(moves, TradeItemMove{ItemID: it.ID, Slot: it.SlotIndex})
	}
	return p.receiveTrade(items, moves, money, gold)
}
