// Opening several bags, boxes or treasure maps of one kind with one call. The piles of the same template and the same
// lock count together, because many bags do not stack. Every bag is opened and taken away before the next one is
// touched, so a refusal in the middle (no room left) keeps the rest and tells why. Bags that let the player pick, titles
// and charms are opened one by one, as are things that are no bags. An unidentified map is identified and opened in
// one step here, because identified maps do not stack and would need a free place each.
package item

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"time"

	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/item"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

const (
	MostBagsAtOnce = 100
	longestOpening = 4 * time.Second
	namesInSummary = 6
	noPetRoom      = UseRefusal("Không đủ chỗ trống cho pet.")
	openingTooLong = UseRefusal("Hãy bấm mở tiếp phần còn lại.")
	openedUnits    = "Đã mở %d %s"
	moreInTheBag   = " và %d loại khác"
)

type OpenedBags struct {
	Count   int
	Result  map[string]interface{}
	Changes []InventoryChange
	Stopped error
}

func (s *Service) BagsToOpen(ctx context.Context, charID, itemID int64) (int, error) {
	piles, tpl, err := s.bagPiles(ctx, charID, itemID)
	if err != nil {
		return 0, err
	}
	if !s.opensInBulk(tpl) {
		return 1, nil
	}
	total := 0
	for _, pile := range piles {
		total += pile.StackCount
	}
	return min(total, MostBagsAtOnce), nil
}

func (s *Service) OpenBags(ctx context.Context, char *character.Character, itemID int64, count int) (*OpenedBags, error) {
	if count <= 0 || count > MostBagsAtOnce {
		return nil, pkgerrors.ErrInvalidInput
	}
	piles, tpl, err := s.bagPiles(ctx, char.ID, itemID)
	if err != nil {
		return nil, err
	}
	if !s.opensInBulk(tpl) {
		return nil, pkgerrors.ErrCannotUseItem
	}
	if char.Level < int(tpl.ReqLevel) {
		return nil, pkgerrors.ErrInsufficientLevel
	}
	units := make([]*item.Item, 0, count)
	for _, pile := range piles {
		for range min(pile.StackCount, count-len(units)) {
			units = append(units, pile)
		}
	}
	if len(units) < count {
		return nil, pkgerrors.ErrInsufficientItems
	}
	opened, merged, tally := s.openUnits(ctx, char, units, tpl)
	if opened.Count == 0 {
		return nil, opened.Stopped
	}
	merged.Message = fmt.Sprintf(openedUnits, opened.Count, tpl.Name) + tally.words()
	merged.GrantedItems = lastOfEachItem(merged.GrantedItems)
	opened.Result = s.effectResultToMap(merged)
	s.countUse(char.ID, tpl, opened.Count)
	s.logger.Info("Bags opened", zap.Int64("character_id", char.ID), zap.Int("template_id", int(tpl.ID)),
		zap.Int("count", opened.Count), zap.Int("asked", count), zap.NamedError("stopped", opened.Stopped))
	return opened, nil
}

func (s *Service) openUnits(ctx context.Context, char *character.Character, units []*item.Item, tpl *models.ItemTemplateTemplate) (*OpenedBags, *ItemEffectResult, *wonTally) {
	opened, merged, tally := &OpenedBags{}, NewEffectResult(), &wonTally{counts: map[string]int{}}
	effect := tpl
	if chart := treasureMaps[int(tpl.ID)]; chart.identified > 0 {
		effect = s.gameDataRec.GetItem(chart.identified)
	}
	uctx := &UseContext{}
	uctx.EffectiveMaxHP, uctx.EffectiveMaxMP = s.EffectiveMax(ctx, char)
	begun := time.Now()
	for _, bag := range units {
		if time.Since(begun) > longestOpening {
			opened.Stopped = openingTooLong
			break
		}
		step, err := s.applyItemEffect(ctx, uctx, char, bag, effect)
		if err != nil {
			opened.Stopped = err
			break
		}
		merged.absorb(step)
		s.tallyWon(tally, step)
		opened.Count++
		if err := s.takeOpened(ctx, opened, bag); err != nil {
			s.logger.Error("opened bag not taken away", zap.Int64("character_id", char.ID), zap.Int64("item_id", bag.ID), zap.Error(err))
			opened.Stopped = err
			break
		}
	}
	return opened, merged, tally
}

func (s *Service) takeOpened(ctx context.Context, opened *OpenedBags, bag *item.Item) error {
	left := bag.StackCount - 1
	var err error
	if left <= 0 {
		err = s.itemRepo.Delete(ctx, bag.ID)
	} else {
		err = s.itemRepo.UpdateStack(ctx, bag.ID, left)
	}
	if err != nil {
		return err
	}
	bag.StackCount = left
	opened.Changes = slices.DeleteFunc(opened.Changes, func(old InventoryChange) bool { return old.Item.ID == bag.ID })
	opened.Changes = append(opened.Changes, InventoryChange{Item: bag, Deleted: left <= 0})
	return nil
}

func (s *Service) bagPiles(ctx context.Context, charID, itemID int64) ([]*item.Item, *models.ItemTemplateTemplate, error) {
	carried, err := s.itemRepo.FindByCharacterAndSlotType(ctx, charID, item.SlotTypeBag)
	if err != nil {
		return nil, nil, err
	}
	at := slices.IndexFunc(carried, func(one *item.Item) bool { return one.ID == itemID })
	if at < 0 {
		return nil, nil, pkgerrors.ErrItemNotFound
	}
	chosen := carried[at]
	if s.gameDataRec == nil || chosen.IsEquipment() {
		return nil, nil, pkgerrors.ErrCannotUseItem
	}
	tpl := s.gameDataRec.GetItem(chosen.TemplateID)
	if tpl == nil {
		return nil, nil, pkgerrors.ErrCannotUseItem
	}
	piles := []*item.Item{chosen}
	for _, one := range carried {
		if one.ID != chosen.ID && !one.IsEquipment() && one.TemplateID == chosen.TemplateID && one.IsBound == chosen.IsBound {
			piles = append(piles, one)
		}
	}
	return piles, tpl, nil
}

func (s *Service) opensInBulk(tpl *models.ItemTemplateTemplate) bool {
	if _, isMap := treasureMaps[int(tpl.ID)]; isMap {
		return treasureOpen
	}
	_, isPlan := planBags[int(tpl.ID)]
	if _, isGem := gemBags[int(tpl.ID)]; isPlan || isGem {
		return true
	}
	quest := &questItemEffectHandler{}
	if int(tpl.UseType) == 4 || !quest.CanHandle(tpl) || (&eventItemEffectHandler{service: s}).CanHandle(tpl) {
		return false
	}
	if s.awardHandler != nil && s.awardHandler.CanHandle(tpl) {
		return choicesOf(s.gameDataRec.GetItemAwardsByItemID(int(tpl.ID))) == nil
	}
	return slices.ContainsFunc([]ItemEffectHandler{
		&moneyBookEffectHandler{service: s}, &expChestEffectHandler{}, &pointEffectHandler{service: s},
		&runeBagEffectHandler{service: s}, &fairyBoxEffectHandler{service: s}, &stoneBagEffectHandler{service: s},
	}, func(rule ItemEffectHandler) bool { return rule.CanHandle(tpl) }) && !(&titleItemEffectHandler{service: s}).CanHandle(tpl)
}

type wonTally struct {
	names  []string
	counts map[string]int
}

func (t *wonTally) add(name string, count int) {
	if name == "" {
		return
	}
	if t.counts[name] == 0 {
		t.names = append(t.names, name)
	}
	t.counts[name] += count
}

func (t *wonTally) words() string {
	if len(t.names) == 0 {
		return "."
	}
	shown := make([]string, 0, namesInSummary)
	for _, name := range t.names[:min(len(t.names), namesInSummary)] {
		shown = append(shown, fmt.Sprintf("%s x%d", name, t.counts[name]))
	}
	words := ": " + strings.Join(shown, ", ")
	if more := len(t.names) - len(shown); more > 0 {
		words += fmt.Sprintf(moreInTheBag, more)
	}
	return words + "."
}

func (s *Service) tallyWon(tally *wonTally, step *ItemEffectResult) {
	tally.add(step.WonName, 1)
	for _, won := range step.GrantedItems {
		tally.add(s.wonName(won), won.Count)
	}
	for _, pet := range step.Pets {
		if pet != nil {
			tally.add(pet.Name, 1)
		}
	}
}

func (s *Service) wonName(won *GrantedItemResult) string {
	if won.Item != nil && won.Item.IsEquipment() {
		return s.EquipmentName(won.Item)
	}
	if tpl := s.gameDataRec.GetItem(won.TemplateID); tpl != nil {
		return tpl.Name
	}
	return ""
}

func lastOfEachItem(granted []*GrantedItemResult) []*GrantedItemResult {
	last := make(map[int64]int, len(granted))
	for i, one := range granted {
		if one.Item != nil {
			last[one.Item.ID] = i
		}
	}
	kept := make([]*GrantedItemResult, 0, len(last))
	for i, one := range granted {
		if one.Item != nil && last[one.Item.ID] == i {
			kept = append(kept, one)
		}
	}
	return kept
}
