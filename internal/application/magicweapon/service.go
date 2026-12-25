// Open-sourced by BaoLT

package magicweapon

import (
	"context"
	"strconv"
	"sync"

	appitem "mcgame-server/internal/application/item"
	domainchar "mcgame-server/internal/domain/character"
	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"
	"mcgame-server/internal/gamedata"
	"mcgame-server/internal/gamedata/models"
	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

type CharacterRepository interface {
	FindByID(ctx context.Context, id int64) (*domainchar.Character, error)
	Update(ctx context.Context, char *domainchar.Character) error
}

type Service struct {
	itemService *appitem.Service
	itemRepo    domainitem.Repository
	charRepo    CharacterRepository
	gameData    *gamedata.Manager
	logger      *zap.Logger

	skillGranter *SkillGranter
	refineMu     sync.Mutex

	pendingResetMu sync.Mutex
	pendingReset   map[int64]*PendingPropReset

	pendingSuccinctMu sync.Mutex
	pendingSuccinct   map[int64]*PendingSuccinct
}

func NewService(itemService *appitem.Service, itemRepo domainitem.Repository, charRepo CharacterRepository, gameData *gamedata.Manager, logger *zap.Logger) *Service {
	return &Service{
		itemService:     itemService,
		itemRepo:        itemRepo,
		charRepo:        charRepo,
		gameData:        gameData,
		logger:          logger,
		pendingReset:    make(map[int64]*PendingPropReset),
		pendingSuccinct: make(map[int64]*PendingSuccinct),
	}
}

func (s *Service) GameData() *gamedata.Manager {
	return s.gameData
}

func (s *Service) SetSkillGranter(g *SkillGranter) {
	s.skillGranter = g
}

func (s *Service) ClearPending(charID int64) {
	s.pendingResetMu.Lock()
	delete(s.pendingReset, charID)
	s.pendingResetMu.Unlock()
	s.pendingSuccinctMu.Lock()
	delete(s.pendingSuccinct, charID)
	s.pendingSuccinctMu.Unlock()
}

func (s *Service) ItemService() *appitem.Service {
	return s.itemService
}

func (s *Service) GetSpirituality(char *domainchar.Character) int64 {
	if char == nil {
		return 0
	}
	v, err := strconv.ParseInt(char.Spirituality, 10, 64)
	if err != nil {
		return 0
	}
	return v
}

func (s *Service) SetSpirituality(char *domainchar.Character, value int64) {
	if char == nil {
		return
	}
	if value < 0 {
		value = 0
	}
	char.Spirituality = strconv.FormatInt(value, 10)
}

func (s *Service) loadOwnedItem(ctx context.Context, charID, itemID int64) (*domainitem.Item, error) {
	if itemID <= 0 {
		return nil, pkgerrors.ErrInvalidArgs
	}
	it, err := s.itemRepo.FindByID(ctx, itemID)
	if err != nil {
		return nil, err
	}
	if it == nil || it.CharacterID != charID {
		return nil, pkgerrors.ErrItemNotOwned
	}
	return it, nil
}

func (s *Service) loadWeapon(ctx context.Context, charID, itemID int64) (*domainitem.Item, *models.EquiptTemplateTemplate, error) {
	it, err := s.loadOwnedItem(ctx, charID, itemID)
	if err != nil {
		return nil, nil, err
	}
	if !it.IsEquipment() || (it.SlotType != domainitem.SlotTypeBag && !it.IsEquipped()) {
		return nil, nil, errNotWeapon
	}
	tpl := s.gameData.GetEquipment(it.TemplateID)
	if !domainmw.IsMWTemplate(tpl) {
		return nil, nil, errNotWeapon
	}
	return it, tpl, nil
}

func (s *Service) loadStone(ctx context.Context, charID, itemID int64, templateID, count int) (*domainitem.Item, error) {
	stone, err := s.loadOwnedItem(ctx, charID, itemID)
	if err != nil {
		return nil, err
	}
	if stone.IsEquipment() || stone.TemplateID != templateID || stone.SlotType != domainitem.SlotTypeBag {
		return nil, pkgerrors.ErrInvalidArgs
	}
	if stone.StackCount < count {
		return nil, errNoStones
	}
	return stone, nil
}

func (s *Service) payer(ctx context.Context, charID, cost int64) (*domainchar.Character, error) {
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil || char == nil {
		return nil, pkgerrors.ErrUnauthorized
	}
	if s.GetSpirituality(char) < cost {
		return nil, errNoSpirit
	}
	return char, nil
}

func (s *Service) addSpirit(ctx context.Context, char *domainchar.Character, change int64) error {
	if change == 0 {
		return nil
	}
	s.SetSpirituality(char, s.GetSpirituality(char)+change)
	return s.persistChar(ctx, char)
}

func (s *Service) payStonesAndSpirit(ctx context.Context, charID int64, stone *domainitem.Item, stones int, spirit int64) (int, error) {
	left := stone.StackCount - stones
	char, err := s.payer(ctx, charID, spirit)
	if err != nil {
		return 0, err
	}
	if _, _, err := s.itemService.ConsumeItemStackByID(ctx, charID, stone.ID, stones); err != nil {
		return 0, err
	}
	return left, s.addSpirit(ctx, char, -spirit)
}

func (s *Service) persistItem(ctx context.Context, it *domainitem.Item) error {
	return s.itemRepo.Update(ctx, it)
}

func (s *Service) persistChar(ctx context.Context, char *domainchar.Character) error {
	return s.charRepo.Update(ctx, char)
}
