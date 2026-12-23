// TradeExchange moves items and currency between two online players.
//
// Order matters: both saves are locked and flushed, the offer is taken out of memory, the database
// moves everything in one transaction, then memory gets the received side. A crash at any point
// leaves the database either before or after the whole trade. A refused trade puts the offer back.
package cache

import (
	"context"
	"errors"
	"fmt"

	"mcgame-server/internal/application/trade"
	"mcgame-server/internal/domain/item"
)

var (
	errTradePlayerOffline = errors.New("trade player is not online")
	errTradeItemChanged   = errors.New("trade item changed")
	errTradeCurrency      = errors.New("trade currency is no longer available")
	errTradeSamePlayer    = errors.New("trade needs two players")
)

type TradeItemMove struct {
	ItemID int64 `json:"id"`
	Slot   int   `json:"slot"`
}

type TradeStore interface {
	ExecuteTrade(ctx context.Context, first trade.Side, second trade.Side, firstMoves []TradeItemMove, secondMoves []TradeItemMove) error
}

type TradeExchange struct {
	cache *PlayerCache
	store TradeStore
}

func NewTradeExchange(cache *PlayerCache, store TradeStore) *TradeExchange {
	return &TradeExchange{cache: cache, store: store}
}

type tradeParty struct {
	side  trade.Side
	data  *PlayerData
	taken []*item.Item
}

func (e *TradeExchange) Exchange(ctx context.Context, first trade.Side, second trade.Side) (*trade.Outcome, error) {
	if first.CharacterID == second.CharacterID {
		return nil, errTradeSamePlayer
	}
	a := &tradeParty{side: first, data: e.cache.GetPlayer(first.CharacterID)}
	b := &tradeParty{side: second, data: e.cache.GetPlayer(second.CharacterID)}
	if a.data == nil || b.data == nil {
		return nil, errTradePlayerOffline
	}

	unlock := lockSaves(a.data, b.data)
	defer unlock()

	for _, party := range []*tradeParty{a, b} {
		if err := e.cache.persistLocked(ctx, party.data); err != nil {
			return nil, err
		}
	}
	if err := a.take(); err != nil {
		return nil, err
	}
	if err := b.take(); err != nil {
		a.giveBack()
		return nil, err
	}

	toB, errB := b.data.planBagSlots(a.taken)
	toA, errA := a.data.planBagSlots(b.taken)
	if err := errors.Join(errA, errB); err != nil {
		a.giveBack()
		b.giveBack()
		return nil, err
	}
	if err := e.store.ExecuteTrade(ctx, first, second, toB, toA); err != nil {
		a.giveBack()
		b.giveBack()
		return nil, err
	}

	receivedByB := b.data.receiveTrade(a.taken, toB, first.Money, first.Gold)
	receivedByA := a.data.receiveTrade(b.taken, toA, second.Money, second.Gold)
	e.refreshWarmItems(ctx, a, receivedByA)
	e.refreshWarmItems(ctx, b, receivedByB)

	return &trade.Outcome{
		ReceivedByCharacter: map[int64][]*item.Item{
			first.CharacterID:  receivedByA,
			second.CharacterID: receivedByB,
		},
		CurrencyByCharacter: map[int64]trade.TradeCurrency{
			first.CharacterID:  a.data.tradeCurrency(),
			second.CharacterID: b.data.tradeCurrency(),
		},
	}, nil
}

func lockSaves(a *PlayerData, b *PlayerData) func() {
	low, high := a, b
	if low.CharacterID > high.CharacterID {
		low, high = high, low
	}
	low.saveMu.Lock()
	high.saveMu.Lock()
	return func() {
		high.saveMu.Unlock()
		low.saveMu.Unlock()
	}
}

func (t *tradeParty) take() error {
	p := t.data
	p.mu.Lock()
	defer p.mu.Unlock()

	if p.Character == nil || p.Character.Money < t.side.Money || p.Character.Gold < t.side.Gold {
		return errTradeCurrency
	}
	taken := make([]*item.Item, 0, len(t.side.ItemIDs))
	for _, id := range t.side.ItemIDs {
		it, ok := p.Items[id]
		if !ok || p.dirtyItems[id] != 0 || it.SlotType != item.SlotTypeBag || it.IsBound {
			return fmt.Errorf("item %d: %w", id, errTradeItemChanged)
		}
		taken = append(taken, it)
	}

	for _, it := range taken {
		delete(p.Items, it.ID)
	}
	p.addTradeCurrency(-t.side.Money, -t.side.Gold)
	t.taken = taken
	return nil
}

func (t *tradeParty) giveBack() {
	p := t.data
	p.mu.Lock()
	defer p.mu.Unlock()
	for _, it := range t.taken {
		p.Items[it.ID] = it
	}
	p.addTradeCurrency(t.side.Money, t.side.Gold)
}

func (p *PlayerData) addTradeCurrency(money int64, gold int64) {
	if money == 0 && gold == 0 {
		return
	}
	p.Character.Money += money
	p.Character.Gold += gold
	p.dirtyChar = p.nextVersion()
}

func (p *PlayerData) freeBagSlots() []int {
	used := make(map[int]bool, len(p.Items))
	for _, it := range p.Items {
		if it.SlotType == item.SlotTypeBag {
			used[it.SlotIndex] = true
		}
	}
	slots := item.DefaultBagSlots
	if p.Character != nil && p.Character.BagSlotNum > 0 {
		slots = p.Character.MaxBagSlots()
	}
	free := make([]int, 0, slots)
	for slot := range slots {
		if !used[slot] {
			free = append(free, slot)
		}
	}
	return free
}

func (p *PlayerData) planBagSlots(incoming []*item.Item) ([]TradeItemMove, error) {
	p.mu.RLock()
	defer p.mu.RUnlock()

	free := p.freeBagSlots()
	if len(free) < len(incoming) {
		return nil, fmt.Errorf("character %d: no room in the bag", p.CharacterID)
	}
	moves := make([]TradeItemMove, 0, len(incoming))
	for i, it := range incoming {
		moves = append(moves, TradeItemMove{ItemID: it.ID, Slot: free[i]})
	}
	return moves, nil
}

func (p *PlayerData) receiveTrade(incoming []*item.Item, moves []TradeItemMove, money int64, gold int64) []*item.Item {
	p.mu.Lock()
	defer p.mu.Unlock()

	received := make([]*item.Item, 0, len(incoming))
	for i, source := range incoming {
		it := copyOf(source)
		it.CharacterID = p.CharacterID
		it.SlotIndex = moves[i].Slot
		if p.bagSlotTaken(it.SlotIndex) {
			if free := p.freeBagSlots(); len(free) > 0 {
				it.SlotIndex = free[0]
				p.dirtyItems[it.ID] = p.nextVersion()
			}
		}
		p.Items[it.ID] = it
		received = append(received, it)
	}
	p.addTradeCurrency(money, gold)
	return received
}

func (p *PlayerData) bagSlotTaken(slot int) bool {
	for _, it := range p.Items {
		if it.SlotType == item.SlotTypeBag && it.SlotIndex == slot {
			return true
		}
	}
	return false
}

func (p *PlayerData) tradeCurrency() trade.TradeCurrency {
	p.mu.RLock()
	defer p.mu.RUnlock()
	return trade.TradeCurrency{Money: p.Character.Money, Gold: p.Character.Gold}
}

func (e *TradeExchange) refreshWarmItems(ctx context.Context, party *tradeParty, received []*item.Item) {
	if e.cache.warmLoader == nil {
		return
	}
	charID := party.side.CharacterID
	for _, it := range party.taken {
		_ = e.cache.warmLoader.UpdateItem(ctx, charID, 0, it.SlotType, it.SlotIndex)
	}
	for _, it := range received {
		_ = e.cache.warmLoader.UpdateItem(ctx, charID, it.ID, it.SlotType, it.SlotIndex)
	}
}
