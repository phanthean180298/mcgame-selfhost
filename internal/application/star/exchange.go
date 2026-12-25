// Open-sourced by BaoLT

// Exchange converts star-related items from the player's bag into speed-up items.
// Client sends: sid (source item instance ID), giid (target item template ID),
// num (quantity), tempFlag (temp bag source flag, currently unused server-side).
// The server consumes `num` of the source item and awards `num` of the target item,
// always bound, as the exchange window tells the player.
// A stone that cannot be placed is given back, and one exchange runs at a time.
// Response: flag, finalNum, finalNme, slotId (see onStarExchage in StarExchange.as).
package star

import (
	"context"
	"errors"
	"fmt"

	domainitem "mcgame-server/internal/domain/item"
)

type ExchangeResult struct {
	FinalNum int
	FinalNme string
	SlotID   int64
	Left     *domainitem.Item
	Made     *domainitem.Item
}

const (
	firstExchangeStone = 3316
	lastExchangeStone  = 3327
)

func isExchangeStone(templateID int) bool {
	return templateID >= firstExchangeStone && templateID <= lastExchangeStone
}

func (s *Service) Exchange(ctx context.Context, charID int64, sourceItemID int64, targetTemplateID int, num int) (*ExchangeResult, error) {
	if s.itemService == nil {
		return nil, fmt.Errorf("star exchange: item service not configured")
	}
	if num <= 0 {
		return nil, fmt.Errorf("star exchange: invalid quantity")
	}

	s.exchangeMu.Lock()
	defer s.exchangeMu.Unlock()
	sourceItem, err := s.itemService.GetItemByID(ctx, charID, sourceItemID)
	if err != nil || sourceItem == nil {
		return nil, fmt.Errorf("star exchange: source item not found")
	}
	if !isExchangeStone(sourceItem.TemplateID) || !isExchangeStone(targetTemplateID) || sourceItem.TemplateID == targetTemplateID {
		return nil, fmt.Errorf("star exchange: item %d cannot become %d", sourceItem.TemplateID, targetTemplateID)
	}
	if sourceItem.SlotType != domainitem.SlotTypeBag {
		return nil, fmt.Errorf("star exchange: source item is not in the bag")
	}
	if sourceItem.StackCount < num {
		return nil, fmt.Errorf("star exchange: not enough source items")
	}

	template, wasBound := sourceItem.TemplateID, sourceItem.IsBound
	left, _, err := s.itemService.ConsumeItemStackByID(ctx, charID, sourceItemID, num)
	if err != nil {
		return nil, fmt.Errorf("star exchange: consume source: %w", err)
	}

	awarded, err := s.itemService.AddItemWithBindAndColor(ctx, charID, targetTemplateID, domainitem.ItemTypeConsumable, num, true, 0)
	if err != nil {
		if _, backErr := s.itemService.AddItemWithBindAndColor(ctx, charID, template, domainitem.ItemTypeConsumable, num, wasBound, 0); backErr != nil {
			return nil, fmt.Errorf("star exchange: %d of item %d of character %d were lost: %w", num, template, charID, errors.Join(err, backErr))
		}
		return nil, fmt.Errorf("star exchange: award target: %w", err)
	}

	targetName := ""
	if tpl := s.itemService.GetItemTemplate(targetTemplateID); tpl != nil {
		targetName = tpl.Name
	}

	return &ExchangeResult{
		FinalNum: num,
		FinalNme: targetName,
		SlotID:   sourceItemID,
		Left:     left,
		Made:     awarded,
	}, nil
}
