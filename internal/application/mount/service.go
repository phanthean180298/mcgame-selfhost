// Open-sourced by BaoLT

// Mount (Thú Cưỡi) application service: riding progression, evolution, dress
// ownership and equip state. State persists under character_feature_states
// feature_key='mount'; mount/dress templates come from TBL_MOUNT / TBL_MOUNT_DRESS.
package mount

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"sort"
	"strconv"
	"sync"
	"time"

	appitem "mcgame-server/internal/application/item"
	domainchar "mcgame-server/internal/domain/character"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata"

	"go.uber.org/zap"
)

const (
	featureKeyMount      = domainfeature.FeatureMount
	mountLevItemTID      = 3804
	mountUpLevItemTID    = 3805
	advMountUpLevItemTID = 6273
	advUpLevThreshold    = 8
	renewPeriod          = 30 * 24 * time.Hour
	mountInfoFallback    = `{"addRate":0,"addRateDay":"0|0|0","dressData":{},"exp":0,"getDate":0,"lv":0,"upLv":0,"useDress":-1}`
)

var (
	ErrCharacterNotFound = errors.New("Không tìm thấy nhân vật")
	ErrDressNotOwned     = errors.New("Chưa sở hữu hình ảnh thú cưỡi này")
	ErrInsufficientItem  = errors.New("Không đủ vật phẩm")
	ErrInsufficientGold  = errors.New("Không đủ vàng")
	ErrDressPermanent    = errors.New("Hình dạng này đã có vĩnh viễn")
	ErrMaxLevel          = errors.New("Thú cưỡi đã đạt cấp tối đa")
	ErrMaxRank           = errors.New("Thú cưỡi đã đạt cảnh giới tối đa")
)

type Service struct {
	featureRepo domainfeature.Repository
	charRepo    domainchar.Repository
	itemService *appitem.Service
	gameData    *gamedata.Manager
	nowFunc     func() time.Time
	logger      *zap.Logger
	mu          sync.Mutex
}

func NewService(featureRepo domainfeature.Repository, charRepo domainchar.Repository, gameData *gamedata.Manager, logger *zap.Logger) *Service {
	if logger == nil {
		logger = zap.NewNop()
	}
	return &Service{
		featureRepo: featureRepo,
		charRepo:    charRepo,
		gameData:    gameData,
		nowFunc:     time.Now,
		logger:      logger,
	}
}

func (s *Service) SetItemService(svc *appitem.Service) {
	s.itemService = svc
}

func (s *Service) SetNowFunc(fn func() time.Time) {
	if fn != nil {
		s.nowFunc = fn
	}
}

func (s *Service) loadState(ctx context.Context, charID int64) (*MountState, error) {
	states, err := s.featureRepo.ListCharacterFeatureStates(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("mount: load feature states: %w", err)
	}
	for _, st := range states {
		if st != nil && st.FeatureKey == featureKeyMount {
			state := mountStateFromMap(st.State)
			state.Exp = max(state.Exp, s.expOfLevel(state.Lv))
			return state, nil
		}
	}
	return defaultMountState(), nil
}

func (s *Service) saveState(ctx context.Context, charID int64, state *MountState) error {
	return s.featureRepo.UpsertCharacterFeatureState(ctx, &domainfeature.CharacterFeatureState{
		CharacterID: charID,
		FeatureKey:  featureKeyMount,
		State:       state.ToMap(),
	})
}

func (s *Service) ownedDresses(state *MountState) map[int]int64 {
	owned := map[int]int64{}
	if s.gameData != nil {
		for lvl := 0; lvl <= state.UpLv; lvl++ {
			row := s.gameData.FindMountByTypeAndLevel(2, lvl)
			if row == nil {
				continue
			}
			if did := int(row.DressID); did > 0 {
				owned[did] = permanentExpiry
			}
		}
	}
	for id, expiry := range state.ExtraDresses {
		if n, err := strconv.Atoi(id); err == nil && owned[n] != permanentExpiry {
			owned[n] = expiry
		}
	}
	return owned
}

func (s *Service) levelCap(upLv int) int {
	if s.gameData == nil {
		return 0
	}
	if row := s.gameData.FindMountByTypeAndLevel(2, upLv); row != nil {
		return int(row.MountLevLimit)
	}
	return 0
}

func (s *Service) MountInfoForLogin(ctx context.Context, charID int64) string {
	state, err := s.loadState(ctx, charID)
	if err != nil {
		s.logger.Warn("mount: login load failed", zap.Int64("char_id", charID), zap.Error(err))
		return mountInfoFallback
	}
	s.renewLuck(state)
	return s.mountInfoJSON(state)
}

func (s *Service) mountInfoJSON(state *MountState) string {
	if state == nil {
		state = defaultMountState()
	}
	dressData := map[string]any{}
	for did := range s.ownedDresses(state) {
		dressData[strconv.Itoa(did)] = 1
	}
	obj := map[string]any{
		"addRate":    state.AddRate,
		"addRateDay": state.AddRateDay,
		"dressData":  dressData,
		"exp":        state.Exp,
		"getDate":    state.GetDate,
		"lv":         state.Lv,
		"upLv":       state.UpLv,
		"useDress":   state.UseDress,
	}
	b, err := json.Marshal(obj)
	if err != nil {
		return mountInfoFallback
	}
	return string(b)
}

func (s *Service) GetMountList(ctx context.Context, charID int64) (map[string]any, error) {
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, err
	}
	s.renewLuck(state)
	owned := s.ownedDresses(state)
	ids := make([]int, 0, len(owned))
	for id := range owned {
		ids = append(ids, id)
	}
	sort.Ints(ids)

	mountList := make([]int, 0, len(ids))
	overdue := make([]int64, 0, len(ids))
	for _, id := range ids {
		mountList = append(mountList, id)
		overdue = append(overdue, owned[id])
	}
	return map[string]any{
		"mountList":        mountList,
		"mountOverdueList": overdue,
		"useDress":         state.UseDress,
		"exp":              state.Exp,
		"addRate":          state.AddRate,
		"lev":              state.Lv,
		"upLv":             state.UpLv,
	}, nil
}

func (s *Service) CheckHaveMount(ctx context.Context, charID int64) (int, error) {
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return 0, err
	}
	if char == nil {
		return 0, nil
	}
	if char.ClassRank >= 1 {
		return 1, nil
	}
	return 0, nil
}

func (s *Service) RenewMount(ctx context.Context, charID int64, dressID int) (int64, int64, error) {
	dress := s.dressTemplate(dressID)
	if dress == nil || dress.Gold <= 0 {
		return 0, 0, ErrDressNotOwned
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return 0, 0, err
	}
	key := strconv.Itoa(dressID)
	if s.ownedDresses(state)[dressID] == permanentExpiry {
		return 0, 0, ErrDressPermanent
	}
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return 0, 0, err
	}
	if char == nil {
		return 0, 0, ErrCharacterNotFound
	}
	cost := int64(dress.Gold)
	if char.Gold < cost {
		return 0, 0, ErrInsufficientGold
	}
	char.Gold -= cost
	if err := s.charRepo.Update(ctx, char); err != nil {
		return 0, 0, fmt.Errorf("mount: deduct gold: %w", err)
	}

	start := s.nowFunc()
	if left := time.UnixMilli(state.ExtraDresses[key]); left.After(start) {
		start = left
	}
	expiry := start.Add(renewPeriod).UnixMilli()
	state.ExtraDresses[key] = expiry
	if err := s.saveState(ctx, charID, state); err != nil {
		return 0, 0, err
	}
	return expiry, char.Gold, nil
}

func (s *Service) dressTemplate(dressID int) *gamedataMountDress {
	if s.gameData == nil {
		return nil
	}
	if tpl := s.gameData.GetMountDress(dressID); tpl != nil {
		return &gamedataMountDress{Gold: int(tpl.Gold)}
	}
	return nil
}

type gamedataMountDress struct {
	Gold int
}
