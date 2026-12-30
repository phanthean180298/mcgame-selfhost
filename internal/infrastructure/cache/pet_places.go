// OpenPetPlaces takes books and gold and gives the places under one lock, so no other call and no save sees half of it.
// The save after the call writes all of it in one transaction. Bound books go first, then small piles.
package cache

import (
	"cmp"
	"context"
	"slices"

	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"
)

func (c *PlayerCache) CountInBag(charID int64, template int) (int, error) {
	data := c.GetPlayer(charID)
	if data == nil {
		return 0, grant.ErrOffline
	}
	data.mu.RLock()
	defer data.mu.RUnlock()
	return countOf(data.pilesInBag(template)), nil
}

func (c *PlayerCache) OpenPetPlaces(ctx context.Context, want grant.PetPlaces) (*grant.PetPlacesOpened, error) {
	count := want.To - want.From
	if count <= 0 || want.From < 0 || want.To > want.Most || want.Books < 0 || want.Books > count || want.Cost < 0 || (want.Books < count) != (want.Cost > 0) {
		return nil, grant.ErrInvalid
	}
	data := c.GetPlayer(want.CharacterID)
	if data == nil {
		return nil, grant.ErrOffline
	}
	opened, gone, err := data.openPetPlaces(want)
	if err != nil {
		return nil, err
	}
	if c.warmLoader != nil {
		for _, it := range gone {
			_ = c.warmLoader.UpdateItem(ctx, want.CharacterID, 0, it.SlotType, it.SlotIndex)
		}
	}
	return opened, nil
}

func (p *PlayerData) openPetPlaces(want grant.PetPlaces) (*grant.PetPlacesOpened, []*item.Item, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	char := p.Character
	if char == nil {
		return nil, nil, grant.ErrOffline
	}
	char.NormalizeSlotFields()
	piles := p.pilesInBag(want.BookID)
	if char.PetMaxNum != want.From || min(countOf(piles), want.To-want.From) != want.Books {
		return nil, nil, grant.ErrPlacesChanged
	}
	purse := &char.GoldBind
	if want.FreeGold {
		purse = &char.Gold
	}
	if *purse < want.Cost {
		return nil, nil, grant.ErrTooPoor
	}

	*purse -= want.Cost
	char.PetMaxNum = want.To
	char.PetSlots = want.To
	p.dirtyChar = p.nextVersion()
	taken, gone := p.takeFromPiles(piles, want.Books)
	return &grant.PetPlacesOpened{Places: want.To, Piles: taken, Gold: *purse}, gone, nil
}

func (p *PlayerData) takeFromPiles(piles []*item.Item, count int) ([]grant.BookPile, []*item.Item) {
	var taken []grant.BookPile
	var gone []*item.Item
	for _, pile := range piles {
		if count == 0 {
			break
		}
		used := min(count, pile.StackCount)
		count -= used
		left := *pile
		left.StackCount -= used
		taken = append(taken, grant.BookPile{ID: pile.ID, SID: pile.CalculateSID(), Left: left.StackCount})
		if left.StackCount > 0 {
			p.Items[pile.ID] = &left
			p.dirtyItems[pile.ID] = p.nextVersion()
			continue
		}
		delete(p.Items, pile.ID)
		delete(p.dirtyItems, pile.ID)
		p.deletedItems = append(p.deletedItems, pile.ID)
		gone = append(gone, pile)
	}
	return taken, gone
}

func (p *PlayerData) pilesInBag(template int) []*item.Item {
	var piles []*item.Item
	for _, it := range p.Items {
		if it.TemplateID == template && it.SlotType == item.SlotTypeBag && !it.IsEquipment() && it.StackCount > 0 {
			piles = append(piles, it)
		}
	}
	slices.SortFunc(piles, func(one, two *item.Item) int {
		if one.IsBound != two.IsBound {
			if one.IsBound {
				return -1
			}
			return 1
		}
		return cmp.Or(cmp.Compare(one.StackCount, two.StackCount), cmp.Compare(one.ID, two.ID))
	})
	return piles
}

func countOf(piles []*item.Item) int {
	count := 0
	for _, pile := range piles {
		count += pile.StackCount
	}
	return count
}
