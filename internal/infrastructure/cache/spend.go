// Spend takes currency, a bag item or a pet from an online player exactly when the database took
// them. Same order as Sell: lock and flush the save, take everything out of memory, write it in one
// transaction. A refusal puts everything back.
package cache

import (
	"context"

	"mcgame-server/internal/application/trade"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/pet"
)

func (c *PlayerCache) Spend(ctx context.Context, spend grant.Spend, store grant.SpendStore) (*grant.Taken, error) {
	points, isPointKind := character.LookupGameKVAccessor(spend.PointType)
	if spend.Money < 0 || spend.Gold < 0 || spend.ItemCount < 0 || spend.Points < 0 || spend.EarnMoney < 0 || (spend.Points > 0 && !isPointKind) {
		return nil, grant.ErrInvalid
	}
	data := c.GetPlayer(spend.CharacterID)
	if data == nil {
		return nil, grant.ErrOffline
	}
	data.saveMu.Lock()
	defer data.saveMu.Unlock()
	if c.GetPlayer(spend.CharacterID) != data {
		return nil, grant.ErrOffline
	}

	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), grantTimeout)
	defer cancel()
	if err := c.persistLocked(ctx, data); err != nil {
		return nil, err
	}
	taken, err := data.takeSpend(spend)
	if err != nil {
		return nil, err
	}
	if err := store(ctx, *taken); err != nil {
		data.returnSpend(spend, taken)
		return nil, err
	}
	if spend.Points > 0 {
		data.receivePoints(points, spend.Points)
	}
	if spend.EarnMoney > 0 {
		data.addCurrency(spend.EarnMoney, 0)
	}
	if c.warmLoader != nil && taken.Item != nil && taken.Left == nil {
		_ = c.warmLoader.UpdateItem(ctx, spend.CharacterID, 0, taken.Item.SlotType, taken.Item.SlotIndex)
	}
	wallet := data.tradeCurrency()
	taken.Money, taken.Gold = wallet.Money, wallet.Gold
	return taken, nil
}

func (p *PlayerData) takeSpend(spend grant.Spend) (*grant.Taken, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.Character == nil {
		return nil, grant.ErrOffline
	}
	if p.Character.Money < spend.Money || p.Character.Gold < spend.Gold {
		return nil, grant.ErrTooPoor
	}
	thing, err := p.spendableItem(spend)
	if err != nil {
		return nil, err
	}
	one, err := p.spendablePet(spend.PetID)
	if err != nil {
		return nil, err
	}
	taken := &grant.Taken{Item: thing, Pet: one, Left: leftOf(thing, spend.ItemCount)}
	delete(p.Items, spend.ItemID)
	if taken.Left != nil {
		p.Items[spend.ItemID] = taken.Left
	}
	delete(p.Pets, spend.PetID)
	p.addTradeCurrency(-spend.Money, -spend.Gold)
	return taken, nil
}

func leftOf(thing *item.Item, count int) *item.Item {
	if thing == nil || count == 0 || count >= thing.StackCount {
		return nil
	}
	left := *thing
	left.StackCount -= count
	return &left
}

func (p *PlayerData) receivePoints(points character.CurrencyAccessor, amount int64) {
	p.mu.Lock()
	defer p.mu.Unlock()
	points.Set(p.Character, points.Get(p.Character)+amount)
}

func (p *PlayerData) spendableItem(spend grant.Spend) (*item.Item, error) {
	id := spend.ItemID
	if id == 0 {
		return nil, nil
	}
	it, ok := p.Items[id]
	if !ok || p.dirtyItems[id] != 0 || it.SlotType != item.SlotTypeBag || spend.ItemCount > it.StackCount {
		return nil, grant.ErrItemChanged
	}
	if it.IsBound && !spend.BoundToo {
		return nil, grant.ErrItemBound
	}
	return it, nil
}

func (p *PlayerData) spendablePet(id int64) (*pet.Pet, error) {
	if id == 0 {
		return nil, nil
	}
	one := p.Pets[id]
	if refusal := trade.PetRefusal(one, p.Character); refusal != nil {
		return nil, grant.Refusal(refusal.Error())
	}
	if p.dirtyPets[id] != 0 {
		return nil, grant.ErrItemChanged
	}
	return one, nil
}

func (p *PlayerData) returnSpend(spend grant.Spend, taken *grant.Taken) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if taken.Item != nil {
		p.Items[taken.Item.ID] = taken.Item
	}
	if taken.Pet != nil {
		p.Pets[taken.Pet.ID] = taken.Pet
	}
	p.addTradeCurrency(spend.Money, spend.Gold)
}
