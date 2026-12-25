// The exchange behind every kind of crafting: some stacks are spent and other items come back.
// Everything that can refuse the exchange is checked first, so a refusal spends nothing: the spent
// stacks must be the player's own, lie in the bag or the temporary bag and hold enough, and the bag
// must have room for the results once the spent stacks have made place. The changes of one call are
// stored together by the write-through save that follows it.
package item

import (
	"context"
	"errors"

	"mcgame-server/internal/domain/item"
	pkgerrors "mcgame-server/pkg/errors"
)

type CraftSpend struct {
	ItemID int64
	Count  int
}

type CraftGain struct {
	TemplateID int
	ItemType   item.ItemType
	Count      int
	IsBound    bool
	ColorCode  int
}

type SpentStack struct {
	Item   *item.Item
	OldSID int
}

type CraftOutcome struct {
	Spent []SpentStack
	Added []*item.Item
}

func (s SpentStack) Gone() bool { return s.Item.StackCount <= 0 }

func (s *Service) ExchangeForCraft(ctx context.Context, charID int64, spends []CraftSpend, gains []CraftGain) (*CraftOutcome, error) {
	spent, err := s.planCraftSpend(ctx, charID, spends)
	if err != nil {
		return nil, err
	}
	if err := s.ensureCraftRoom(ctx, charID, spent, gains); err != nil {
		return nil, err
	}

	for i, stack := range spent {
		if err := s.storeStackCount(ctx, stack.Item); err != nil {
			return nil, errors.Join(err, s.returnCraftSpend(ctx, spent[:i], spends))
		}
	}
	before, err := s.bagCounts(ctx, charID)
	if err != nil {
		return nil, errors.Join(err, s.returnCraftSpend(ctx, spent, spends))
	}
	for i, gain := range gains {
		if _, err := s.AddItemWithBindAndColor(ctx, charID, gain.TemplateID, gain.ItemType, gain.Count, gain.IsBound, gain.ColorCode); err != nil {
			if i > 0 {
				return nil, err
			}
			return nil, errors.Join(err, s.returnCraftSpend(ctx, spent, spends))
		}
	}
	added, err := s.bagStacksGrownSince(ctx, charID, before)
	if err != nil {
		return nil, err
	}
	return &CraftOutcome{Spent: spent, Added: added}, nil
}

func (s *Service) planCraftSpend(ctx context.Context, charID int64, spends []CraftSpend) ([]SpentStack, error) {
	if len(spends) == 0 {
		return nil, pkgerrors.ErrInvalidInput
	}
	spent := make([]SpentStack, 0, len(spends))
	position := make(map[int64]int, len(spends))
	for _, spend := range spends {
		if spend.Count <= 0 {
			return nil, pkgerrors.ErrInvalidInput
		}
		at, seen := position[spend.ItemID]
		if !seen {
			stored, err := s.GetItemByID(ctx, charID, spend.ItemID)
			if err != nil {
				return nil, err
			}
			if stored.SlotType != item.SlotTypeBag && stored.SlotType != item.SlotTypeTempBag {
				return nil, pkgerrors.ErrItemNotFound
			}
			stack := *stored
			at = len(spent)
			position[spend.ItemID] = at
			spent = append(spent, SpentStack{Item: &stack, OldSID: stack.CalculateSID()})
		}
		if spent[at].Item.StackCount < spend.Count {
			return nil, pkgerrors.ErrInvalidInput
		}
		spent[at].Item.StackCount -= spend.Count
	}
	return spent, nil
}

func (s *Service) ensureCraftRoom(ctx context.Context, charID int64, spent []SpentStack, gains []CraftGain) error {
	stored, err := s.itemRepo.FindByCharacterAndSlotType(ctx, charID, item.SlotTypeBag)
	if err != nil {
		return err
	}
	left := make(map[int64]int, len(spent))
	for _, stack := range spent {
		left[stack.Item.ID] = stack.Item.StackCount
	}
	bag := make([]item.Item, 0, len(stored))
	for _, it := range stored {
		stack := *it
		if count, isSpent := left[it.ID]; isSpent {
			stack.StackCount = count
		}
		if stack.StackCount > 0 {
			bag = append(bag, stack)
		}
	}

	maxSlots := s.getMaxSlots(ctx, charID, item.SlotTypeBag)
	for _, gain := range gains {
		if gain.Count <= 0 {
			return pkgerrors.ErrInvalidInput
		}
		color := s.resolveItemColorCode(gain.TemplateID, gain.ItemType, gain.ColorCode)
		maxStack := s.maxStackSize(gain.TemplateID, gain.ItemType)
		todo := gain.Count
		for i := range bag {
			same := bag[i].TemplateID == gain.TemplateID && bag[i].ItemType == gain.ItemType &&
				bag[i].IsBound == gain.IsBound && bag[i].ColorCode == color
			if same && bag[i].StackCount < maxStack {
				moved := min(todo, maxStack-bag[i].StackCount)
				bag[i].StackCount += moved
				todo -= moved
			}
		}
		for ; todo > 0; todo -= maxStack {
			bag = append(bag, item.Item{
				TemplateID: gain.TemplateID, ItemType: gain.ItemType, IsBound: gain.IsBound,
				ColorCode: color, StackCount: min(todo, maxStack),
			})
			if len(bag) > maxSlots {
				return pkgerrors.ErrInventoryFull
			}
		}
	}
	return nil
}

func (s *Service) storeStackCount(ctx context.Context, stack *item.Item) error {
	if stack.StackCount <= 0 {
		return s.itemRepo.Delete(ctx, stack.ID)
	}
	return s.itemRepo.UpdateStack(ctx, stack.ID, stack.StackCount)
}

func (s *Service) returnCraftSpend(ctx context.Context, spent []SpentStack, spends []CraftSpend) error {
	var failed error
	for _, stack := range spent {
		wasGone := stack.Gone()
		original := *stack.Item
		for _, spend := range spends {
			if spend.ItemID == original.ID {
				original.StackCount += spend.Count
			}
		}
		if wasGone {
			failed = errors.Join(failed, s.itemRepo.Create(ctx, &original))
			continue
		}
		failed = errors.Join(failed, s.itemRepo.UpdateStack(ctx, original.ID, original.StackCount))
	}
	return failed
}

func (s *Service) bagCounts(ctx context.Context, charID int64) (map[int64]int, error) {
	stored, err := s.itemRepo.FindByCharacterAndSlotType(ctx, charID, item.SlotTypeBag)
	if err != nil {
		return nil, err
	}
	counts := make(map[int64]int, len(stored))
	for _, it := range stored {
		counts[it.ID] = it.StackCount
	}
	return counts, nil
}

func (s *Service) bagStacksGrownSince(ctx context.Context, charID int64, before map[int64]int) ([]*item.Item, error) {
	stored, err := s.itemRepo.FindByCharacterAndSlotType(ctx, charID, item.SlotTypeBag)
	if err != nil {
		return nil, err
	}
	var grown []*item.Item
	for _, it := range stored {
		if it.StackCount > before[it.ID] {
			grown = append(grown, it)
		}
	}
	return grown, nil
}
