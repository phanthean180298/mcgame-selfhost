// Grant gives currency and items to an online player exactly when the database accepted them.
//
// The player's save is locked and flushed, bag slots are chosen, store writes everything in one
// transaction and fills in the item ids, then memory gets the same change. When store refuses,
// memory is untouched. Points paid for the grant were taken by store too, so memory only follows. The write does not stop halfway when the player disconnects.
// Silver and gold paid for it leave memory before the write, so nothing else can spend them, and come back when store refuses.
package cache

import (
	"context"
	"time"

	"mcgame-server/internal/application/trade"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/domain/pet"
)

const grantTimeout = 10 * time.Second

func (c *PlayerCache) Grant(ctx context.Context, assets grant.Assets, store grant.StoreFunc) (*grant.Outcome, error) {
	points, isPointKind := character.LookupGameKVAccessor(assets.PointType)
	if min(assets.Money, assets.Gold, assets.PointCost, assets.CostMoney, assets.CostGold) < 0 || (assets.PointCost > 0 && !isPointKind) {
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
	if err := data.payCost(assets); err != nil {
		return nil, err
	}
	if err := store(ctx, placed); err != nil {
		data.addCurrency(assets.CostMoney, assets.CostGold)
		return nil, err
	}

	left := data.payPoints(points, assets.PointCost)
	received := data.receiveGrant(placed, assets.Money, assets.Gold)
	if assets.Pet != nil {
		data.receivePets([]*pet.Pet{assets.Pet})
	}
	if c.warmLoader != nil {
		for _, it := range received {
			_ = c.warmLoader.UpdateItem(ctx, assets.CharacterID, it.ID, it.SlotType, it.SlotIndex)
		}
	}
	wallet := data.tradeCurrency()
	return &grant.Outcome{Items: received, Pet: data.GetPet(petID(assets.Pet)), Money: wallet.Money, Gold: wallet.Gold, Points: left}, nil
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

func (p *PlayerData) payCost(assets grant.Assets) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.Character.Money < assets.CostMoney || p.Character.Gold < assets.CostGold {
		return grant.ErrTooPoor
	}
	if assets.Pet != nil && len(p.Pets) >= trade.PetPlaces(p.Character) {
		return grant.ErrPetsFull
	}
	p.addTradeCurrency(-assets.CostMoney, -assets.CostGold)
	return nil
}

func (p *PlayerData) addCurrency(money int64, gold int64) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.addTradeCurrency(money, gold)
}

func petID(one *pet.Pet) int64 {
	if one == nil {
		return 0
	}
	return one.ID
}

func (p *PlayerData) receiveGrant(items []*item.Item, money int64, gold int64) []*item.Item {
	moves := make([]TradeItemMove, 0, len(items))
	for _, it := range items {
		moves = append(moves, TradeItemMove{ItemID: it.ID, Slot: it.SlotIndex})
	}
	return p.receiveTrade(items, moves, money, gold)
}

func (p *PlayerData) payPoints(points character.CurrencyAccessor, cost int64) int64 {
	if cost == 0 {
		return 0
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	left := max(points.Get(p.Character)-cost, 0)
	points.Set(p.Character, left)
	return left
}
