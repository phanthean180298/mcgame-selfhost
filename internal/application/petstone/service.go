// Open-sourced by BaoLT

// Pet stones (Tụ Linh Bảo Thạch): the character's stone bag, combining, energy stones,
// resolving and inlaying. Stones never enter the normal item bag.
package petstone

import (
	"context"
	"errors"
	"fmt"
	"math/rand"
	"sync"

	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainfeature "mcgame-server/internal/domain/statfeature"
	gamedata "mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const (
	bagFeatureKey = domainfeature.FeaturePetStone

	currencyEnergyStone = domainchar.CurrencyEnergyStone

	energyCostPassive = 500
	energyCostSpecial = 1000
)

var (
	ErrCharacterMissing        = errors.New("tụ linh: không tìm thấy nhân vật")
	ErrInvalidSlot             = errors.New("tụ linh: ô túi không hợp lệ")
	ErrStoneNotFound           = errors.New("tụ linh: không tìm thấy bảo thạch")
	ErrInvalidQty              = errors.New("tụ linh: số lượng không hợp lệ")
	ErrInsufficientQty         = errors.New("tụ linh: không đủ bảo thạch")
	ErrNoNextTier              = errors.New("tụ linh: bảo thạch đã đạt cấp tối đa")
	ErrInsufficientSil         = errors.New("tụ linh: không đủ bạc")
	ErrInvalidInlaySlot        = errors.New("tụ linh: ô khảm không hợp lệ")
	ErrInlaySlotTaken          = errors.New("tụ linh: ô khảm đã có bảo thạch")
	ErrInlaySlotEmpty          = errors.New("tụ linh: ô khảm trống")
	ErrNotEnergyStone          = errors.New("tụ linh: không phải tụ linh thạch")
	ErrNotEnergySlot           = errors.New("tụ linh: ô không phải ô tụ linh")
	ErrInsufficientEnergyStone = errors.New("tụ linh: không đủ tụ linh thạch")
	ErrNoEnergyTarget          = errors.New("tụ linh: không tìm thấy tụ linh thạch mục tiêu")
	ErrAbsorbNeedsFive         = errors.New("tụ linh: cần đúng 5 bảo thạch cấp 5")
	ErrInvalidSkillType        = errors.New("tụ linh: loại kỹ năng không hợp lệ")
	ErrNotPetEquip             = errors.New("tụ linh: chỉ khảm được trên trang bị pet của mình")
	ErrSamePropStone           = errors.New("tụ linh: trang bị này đã có bảo thạch cùng thuộc tính")
	ErrNoSkillPool             = errors.New("tụ linh: không có kỹ năng để khảm")
)

type ItemPort interface {
	GetItemByID(ctx context.Context, charID int64, itemID int64) (*domainitem.Item, error)
	PetEquipTemplate(it *domainitem.Item) *models.EquiptTemplateTemplate
	SavePetEquip(ctx context.Context, charID int64, changed *domainitem.Item) (*domainitem.Item, error)
}

type Service struct {
	featureRepo domainfeature.Repository
	charRepo    domainchar.Repository
	items       ItemPort
	gameData    *gamedata.Manager
	logger      *zap.Logger
	rng         func(n int) int
	mu          sync.Mutex
}

func NewService(featureRepo domainfeature.Repository, charRepo domainchar.Repository, items ItemPort, gameData *gamedata.Manager, logger *zap.Logger) *Service {
	if logger == nil {
		logger = zap.NewNop()
	}
	return &Service{featureRepo: featureRepo, charRepo: charRepo, items: items, gameData: gameData, logger: logger, rng: rand.Intn}
}

func (s *Service) pick(ids []int) int {
	if len(ids) == 0 {
		return 0
	}
	roll := s.rng
	if roll == nil {
		roll = rand.Intn
	}
	return ids[roll(len(ids))]
}

func (s *Service) loadBag(ctx context.Context, charID int64) (*BagState, error) {
	states, err := s.featureRepo.ListCharacterFeatureStates(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("petstone: load feature states: %w", err)
	}
	for _, st := range states {
		if st != nil && st.FeatureKey == bagFeatureKey {
			return bagStateFromMap(st.State), nil
		}
	}
	return defaultBagState(), nil
}

func (s *Service) saveBag(ctx context.Context, charID int64, state *BagState) error {
	return s.featureRepo.UpsertCharacterFeatureState(ctx, &domainfeature.CharacterFeatureState{
		CharacterID: charID,
		FeatureKey:  bagFeatureKey,
		State:       state.toPersist(),
	})
}

func (s *Service) loadChar(ctx context.Context, charID int64) (*domainchar.Character, error) {
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("petstone: load character: %w", err)
	}
	if char == nil {
		return nil, ErrCharacterMissing
	}
	return char, nil
}

func (s *Service) stone(giid int) *gamedataStone {
	if s.gameData == nil || giid <= 0 {
		return nil
	}
	t := s.gameData.GetPetStone(giid)
	if t == nil {
		return nil
	}
	return &gamedataStone{
		nextID:     int(t.NextID),
		costSil:    int(t.CostSil),
		resolveNum: int(t.ResolveNum),
		energyFlag: int(t.EnergyFlag),
		energyID:   int(t.EnergyID),
		level:      int(t.Level),
		propType:   int(t.PropType),
	}
}

type gamedataStone struct {
	nextID     int
	costSil    int
	resolveNum int
	energyFlag int
	energyID   int
	level      int
	propType   int
}

func (s *Service) Wallet(ctx context.Context, charID int64) map[string]interface{} {
	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return nil
	}
	return map[string]interface{}{"money": char.Money, "energyStone": char.EnergyStone}
}
