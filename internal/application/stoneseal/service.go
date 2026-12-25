// Open-sourced by BaoLT

// Stone Seal (Ấn Thạch DURRAS) application service. Persists the per-equip seal
// state (feature_key='stone_seal') and serves the panel RPCs: stoneSealGetData,
// stoneSealSetStone, stoneSealRemoveStone, stoneSealRemoveAllStone,
// stoneSealSwapStone (this file) plus stoneSealBore / stoneSealSuccinct (upgrade.go).
//
// Stones are consumed from / returned to the normal item bag via ItemPort. The
// returned stone item type defaults to ItemTypeMaterial (the persisted state only
// keeps the template id; calibrate against live-log if a stone is a consumable).
// Currency deductions (stoneSealPoint dust / gold) follow the codebase pattern of
// mutating char + charRepo.Update without a separate currency push (the client
// reconciles on its next sync), matching soul/mount.
package stoneseal

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"slices"
	"sync"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainfeature "mcgame-server/internal/domain/statfeature"

	"go.uber.org/zap"
)

const featureKey = domainfeature.FeatureStoneSeal

var (
	ErrInvalidEquip     = errors.New("Vị trí trang bị không hợp lệ")
	ErrInvalidSeal      = errors.New("Vị trí ô không hợp lệ")
	ErrHoleNotBored     = errors.New("Ô chưa khai mở")
	ErrHoleOccupied     = errors.New("Ô đã có ấn thạch")
	ErrHoleEmpty        = errors.New("Ô trống")
	ErrHoleAlreadyBored = errors.New("Ô đã khai mở")
	ErrAllHolesBored    = errors.New("Đã khai mở tối đa")
	ErrMaxSealLevel     = errors.New("Cấp kết ấn đã tối đa")
	ErrItemNotFound     = errors.New("Không tìm thấy vật phẩm")
	ErrNotDiamond       = errors.New("Vật liệu không hợp lệ")
	ErrInsufficientDust = errors.New("Không đủ bụi ấn thạch")
	ErrInsufficientGold = errors.New("Không đủ vàng")
	ErrNotGem           = errors.New("Vui lòng đặt bảo thạch chính xác")
	ErrBagFull          = errors.New("Túi đã đầy, không thể gỡ bảo thạch")
	ErrCharacterMissing = errors.New("Không tìm thấy nhân vật")
)

type ItemPort interface {
	GetItemByID(ctx context.Context, charID int64, itemID int64) (*domainitem.Item, error)
	ConsumeItemStackByID(ctx context.Context, charID int64, itemID int64, count int) (*domainitem.Item, bool, error)
	AddItemWithBind(ctx context.Context, charID int64, templateID int, itemType domainitem.ItemType, stackCount int, isBound bool) (*domainitem.Item, error)
	IsDiamondItem(templateID int) bool
}

type Service struct {
	featureRepo domainfeature.Repository
	charRepo    domainchar.Repository
	items       ItemPort
	logger      *zap.Logger
	isGem       func(templateID int) bool
	mu          sync.Mutex
}

func NewService(featureRepo domainfeature.Repository, charRepo domainchar.Repository, items ItemPort, logger *zap.Logger) *Service {
	if logger == nil {
		logger = zap.NewNop()
	}
	return &Service{featureRepo: featureRepo, charRepo: charRepo, items: items, logger: logger}
}

func (s *Service) SetGemCheck(isGem func(templateID int) bool) {
	s.isGem = isGem
}

func (s *Service) loadState(ctx context.Context, charID int64) (*State, error) {
	states, err := s.featureRepo.ListCharacterFeatureStates(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("stoneseal: load feature states: %w", err)
	}
	for _, st := range states {
		if st != nil && st.FeatureKey == featureKey {
			return stateFromMap(st.State), nil
		}
	}
	return defaultState(), nil
}

func (s *Service) saveState(ctx context.Context, charID int64, state *State) error {
	return s.featureRepo.UpsertCharacterFeatureState(ctx, &domainfeature.CharacterFeatureState{
		CharacterID: charID,
		FeatureKey:  featureKey,
		State:       state.toPersist(),
	})
}

func (s *Service) GetData(ctx context.Context, charID int64) (map[string]interface{}, error) {
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, err
	}
	return state.toStone(), nil
}

func (s *Service) SetStone(ctx context.Context, charID int64, equipSid, sealIndex int, stoneItemID int64) (map[string]interface{}, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := validateEquip(equipSid); err != nil {
		return nil, err
	}
	if err := validateSeal(sealIndex); err != nil {
		return nil, err
	}
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, err
	}
	entry := state.entry(equipSid)
	switch v, ok := entry.Data[sealIndex]; {
	case !ok:
		return nil, ErrHoleNotBored
	case v > EmptyHole:
		return nil, ErrHoleOccupied
	}

	item, err := s.items.GetItemByID(ctx, charID, stoneItemID)
	if err != nil {
		return nil, fmt.Errorf("stoneseal: lookup stone: %w", err)
	}
	if item == nil {
		return nil, ErrItemNotFound
	}
	templateID, isBound := item.TemplateID, item.IsBound
	if s.isGem != nil && !s.isGem(templateID) {
		return nil, ErrNotGem
	}
	if err := s.consumeOne(ctx, charID, stoneItemID); err != nil {
		return nil, fmt.Errorf("stoneseal: consume stone: %w", err)
	}

	entry.Data[sealIndex], entry.Bound[sealIndex] = templateID, isBound
	if err := s.saveState(ctx, charID, state); err != nil {
		if backErr := s.returnStone(ctx, charID, templateID, isBound); backErr != nil {
			return nil, errors.Join(err, backErr)
		}
		return nil, err
	}
	return state.toStone(), nil
}

func (s *Service) RemoveStone(ctx context.Context, charID int64, equipSid, sealIndex int) (map[string]interface{}, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := validateEquip(equipSid); err != nil {
		return nil, err
	}
	if err := validateSeal(sealIndex); err != nil {
		return nil, err
	}
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, err
	}
	entry := state.entry(equipSid)
	templateID, ok := entry.Data[sealIndex]
	if !ok || templateID <= EmptyHole {
		return nil, ErrHoleEmpty
	}

	entry.Data[sealIndex] = EmptyHole
	if err := s.saveState(ctx, charID, state); err != nil {
		return nil, err
	}
	if err := s.returnStone(ctx, charID, templateID, entry.Bound[sealIndex]); err != nil {
		entry.Data[sealIndex] = templateID
		return nil, errors.Join(ErrBagFull, s.saveState(ctx, charID, state))
	}
	return state.toStone(), nil
}

func (s *Service) RemoveAllStone(ctx context.Context, charID int64, equipSid int) (map[string]interface{}, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := validateEquip(equipSid); err != nil {
		return nil, err
	}
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, err
	}
	entry := state.entry(equipSid)
	for _, idx := range slices.Sorted(maps.Keys(entry.Data)) {
		templateID := entry.Data[idx]
		if templateID <= EmptyHole {
			continue
		}
		entry.Data[idx] = EmptyHole
		if err := s.saveState(ctx, charID, state); err != nil {
			return nil, err
		}
		if err := s.returnStone(ctx, charID, templateID, entry.Bound[idx]); err != nil {
			entry.Data[idx] = templateID
			return nil, errors.Join(ErrBagFull, s.saveState(ctx, charID, state))
		}
	}
	return state.toStone(), nil
}

func (s *Service) SwapStone(ctx context.Context, charID int64, equipSid, idx1, idx2 int) (map[string]interface{}, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := validateEquip(equipSid); err != nil {
		return nil, err
	}
	if err := validateSeal(idx1); err != nil {
		return nil, err
	}
	if err := validateSeal(idx2); err != nil {
		return nil, err
	}
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, err
	}
	entry := state.entry(equipSid)
	v1, ok1 := entry.Data[idx1]
	v2, ok2 := entry.Data[idx2]
	if !ok1 || !ok2 {
		return nil, ErrHoleNotBored
	}
	entry.Data[idx1], entry.Data[idx2] = v2, v1
	entry.Bound[idx1], entry.Bound[idx2] = entry.Bound[idx2], entry.Bound[idx1]
	if err := s.saveState(ctx, charID, state); err != nil {
		return nil, err
	}
	return state.toStone(), nil
}

func (s *Service) returnStone(ctx context.Context, charID int64, templateID int, isBound bool) error {
	item, err := s.items.AddItemWithBind(ctx, charID, templateID, domainitem.ItemTypeMaterial, 1, isBound)
	if err != nil {
		s.logger.Warn("stoneseal: return stone to bag failed",
			zap.Int64("char_id", charID), zap.Int("template_id", templateID), zap.Error(err))
		return err
	}
	noteChange(ctx, item, false)
	return nil
}

func validateEquip(equipSid int) error {
	if equipSid < MinEquipSid || equipSid > MaxEquipSid {
		return ErrInvalidEquip
	}
	return nil
}

func validateSeal(sealIndex int) error {
	if sealIndex < MinSealIndex || sealIndex > MaxSealIndex {
		return ErrInvalidSeal
	}
	return nil
}
