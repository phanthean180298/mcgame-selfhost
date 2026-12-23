// Sell takes one bag item from an online player and pays silver for it, exactly when the database
// accepted the sale. Same order as Grant: lock and flush the save, take the item out of memory,
// write everything in one transaction, then add the money. A refused sale puts the item back.
package cache

import (
	"context"

	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
)

func (c *PlayerCache) Sell(ctx context.Context, sale grant.Sale, store grant.SaleStore) (*grant.SaleOutcome, error) {
	if sale.Money < 0 || sale.MoneyBind < 0 || sale.Money+sale.MoneyBind <= 0 {
		return nil, grant.ErrInvalid
	}
	data := c.GetPlayer(sale.CharacterID)
	if data == nil {
		return nil, grant.ErrOffline
	}
	data.saveMu.Lock()
	defer data.saveMu.Unlock()
	if c.GetPlayer(sale.CharacterID) != data {
		return nil, grant.ErrOffline
	}

	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), grantTimeout)
	defer cancel()
	if err := c.persistLocked(ctx, data); err != nil {
		return nil, err
	}
	sold, err := data.takeForSale(sale)
	if err != nil {
		return nil, err
	}
	if err := store(ctx, sale); err != nil {
		data.AddItemWithoutDirty(sold)
		return nil, err
	}
	if c.warmLoader != nil {
		_ = c.warmLoader.UpdateItem(ctx, sale.CharacterID, 0, sold.SlotType, sold.SlotIndex)
	}
	outcome := data.paySale(sale)
	outcome.Item = sold
	return outcome, nil
}

func (p *PlayerData) takeForSale(sale grant.Sale) (*item.Item, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	it, ok := p.Items[sale.ItemID]
	if p.Character == nil || !ok || p.dirtyItems[sale.ItemID] != 0 || it.SlotType != item.SlotTypeBag || it.StackCount != sale.StackCount {
		return nil, grant.ErrItemChanged
	}
	delete(p.Items, sale.ItemID)
	return it, nil
}

func (p *PlayerData) paySale(sale grant.Sale) *grant.SaleOutcome {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.Character.Money += sale.Money
	p.Character.MoneyBind += sale.MoneyBind
	p.dirtyChar = p.nextVersion()
	return &grant.SaleOutcome{Money: p.Character.Money, MoneyBind: p.Character.MoneyBind}
}
