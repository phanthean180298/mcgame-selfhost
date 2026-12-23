// Open-sourced by BaoLT

package magicweapon

import (
	"context"
	"time"

	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (s *Service) ShowMWInfo(ctx context.Context, charID, equipItemID int64) (*domainmw.SubFlag, error) {
	equip, err := s.loadOwnedItem(ctx, charID, equipItemID)
	if err != nil {
		return nil, err
	}
	tpl := s.gameData.GetEquipment(equip.TemplateID)
	if !domainmw.IsMWTemplate(tpl) {
		return &domainmw.SubFlag{}, nil
	}
	return domainmw.ParseSubFlag(domainmw.PropString(equip, domainmw.PropKeyFlag)), nil
}

func (s *Service) SucinctMW(ctx context.Context, charID, equipItemID int64, lockArr [3]bool, autoBuy bool) (*SuccinctRollResult, error) {
	return s.refine(ctx, charID, equipItemID, lockArr, autoBuy, 1)
}

func (s *Service) SucinctMWByVip(ctx context.Context, charID, equipItemID int64, lockArr [3]bool, autoBuy bool) (*SuccinctRollResult, error) {
	return s.refine(ctx, charID, equipItemID, lockArr, autoBuy, vipRolls)
}

func (s *Service) refine(ctx context.Context, charID, equipItemID int64, lockArr [3]bool, autoBuy bool, rolls int) (*SuccinctRollResult, error) {
	s.refineMu.Lock()
	defer s.refineMu.Unlock()

	equip, err := s.loadOwnedItem(ctx, charID, equipItemID)
	if err != nil {
		return nil, err
	}
	if !refinable(equip, s.gameData.GetEquipment(equip.TemplateID)) {
		return nil, errNotRefinable
	}
	current := domainmw.ParseSubFlag(domainmw.PropString(equip, domainmw.PropKeyFlag))
	stones := refineStones(current, lockArr) * rolls
	if stones == 0 {
		return nil, errNothingToRefine
	}

	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil || char == nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	if rolls > 1 && char.CurrentPMLevel(time.Now()) <= 0 {
		return nil, errVipOnly
	}

	have, err := s.itemService.CountCarriedItemsByTemplateID(ctx, charID, domainmw.StoneSuccinct)
	if err != nil {
		return nil, err
	}
	missing := max(stones-have, 0)
	if missing > 0 && !autoBuy {
		return nil, errNoRefineStones
	}
	result := &SuccinctRollResult{ItemID: equip.ID, Old: current, LockArr: lockArr}
	if missing > 0 {
		if !payGold(char, int64(missing)*domainmw.RefineStonePrice) {
			return nil, errNoGold
		}
		if err := s.persistChar(ctx, char); err != nil {
			return nil, err
		}
		result.Paid = true
		result.Gold, result.GoldBind = char.Gold, char.GoldBind
	}
	if used := stones - missing; used > 0 {
		spent, err := s.itemService.ConsumeCarriedItemsByTemplateID(ctx, charID, domainmw.StoneSuccinct, used)
		if err != nil {
			return nil, err
		}
		result.Spent = spent
	}

	for range rolls {
		result.Options = append(result.Options, rollLines(current, lockArr))
	}

	s.pendingSuccinctMu.Lock()
	s.pendingSuccinct[charID] = &PendingSuccinct{ItemID: equip.ID, Options: result.Options}
	s.pendingSuccinctMu.Unlock()

	s.logger.Info("MW succinct rolled",
		zap.Int64("char_id", charID),
		zap.Int64("item_id", equip.ID),
		zap.Int("rolls", rolls),
		zap.Int("stones", stones),
		zap.Int("bought", missing))

	return result, nil
}

func (s *Service) OnSureSuccinctMW(ctx context.Context, charID int64, confirm, option int) (*SuccinctSureResult, *domainitem.Item, error) {
	s.refineMu.Lock()
	defer s.refineMu.Unlock()

	s.pendingSuccinctMu.Lock()
	pending, ok := s.pendingSuccinct[charID]
	if ok && confirm == 1 && (option < 0 || option >= len(pending.Options)) {
		s.pendingSuccinctMu.Unlock()
		return nil, nil, pkgerrors.ErrInvalidArgs
	}
	if ok {
		delete(s.pendingSuccinct, charID)
	}
	s.pendingSuccinctMu.Unlock()

	if !ok {
		return &SuccinctSureResult{HadPending: false}, nil, nil
	}

	if confirm != 1 {
		equip, _ := s.loadOwnedItem(ctx, charID, pending.ItemID)
		current := domainmw.ParseSubFlag(domainmw.PropString(equip, domainmw.PropKeyFlag))
		return &SuccinctSureResult{
			HadPending: true,
			Discarded:  true,
			Flag:       current,
		}, nil, nil
	}

	equip, err := s.loadOwnedItem(ctx, charID, pending.ItemID)
	if err != nil {
		return nil, nil, err
	}

	chosen := pending.Options[option]
	encoded, err := chosen.Encode()
	if err != nil {
		return nil, nil, err
	}
	domainmw.SetPropString(equip, domainmw.PropKeyFlag, encoded)
	equip.StarLevel = fullLines(chosen)
	if err := s.persistItem(ctx, equip); err != nil {
		return nil, nil, err
	}

	return &SuccinctSureResult{
		HadPending:  true,
		Flag:        chosen,
		WasEquipped: domainmw.IsSubEquipped(equip),
	}, equip, nil
}

func (s *Service) ClearPendingSuccinct(charID int64) {
	s.pendingSuccinctMu.Lock()
	delete(s.pendingSuccinct, charID)
	s.pendingSuccinctMu.Unlock()
}
