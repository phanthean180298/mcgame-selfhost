// Open-sourced by BaoLT

// Decoration hole level-up service for the addDecoHoleLevel RPC.
// State is persisted via the generic character feature-state store under FeatureDecoHole.
// Each position (1-4) tracks the current hole template id, open level, and accumulated rune stats.
// As the client shows it, a level costs cost_num DecoSilver (CurrencyDecoSilver = 216) and cost_sil bound
// money; both are spent whether the level succeeds or not.
package dress

import (
	"context"
	"errors"
	"fmt"
	"math/rand"
	"strconv"
	"sync"
	"time"

	domainchar "mcgame-server/internal/domain/character"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const (
	decoHolePositionMin = 1
	decoHolePositionMax = 4
)

var (
	ErrDecoHoleInvalidPosition   = errors.New("Vị trí ô không hợp lệ")
	ErrDecoHoleInsufficientSil   = errors.New("Không đủ Bí Ngân")
	ErrDecoHoleInsufficientMoney = errors.New("Không đủ ngân phiếu")
)

type HolePosition struct {
	ID         int64
	Cid        int64
	Did        int64
	Hid        int64
	IsShow     int
	N          int
	Position   int
	ShowLvl    int
	ActiveFlag string
	R          [16]int
	level      int
}

type DecoHoleState struct {
	Positions map[int]*HolePosition
}

type featureStateRepo interface {
	ListCharacterFeatureStates(ctx context.Context, charID int64) ([]*domainfeature.CharacterFeatureState, error)
	UpsertCharacterFeatureState(ctx context.Context, state *domainfeature.CharacterFeatureState) error
}

type charRepoForDeco interface {
	FindByID(ctx context.Context, id int64) (*domainchar.Character, error)
	Update(ctx context.Context, char *domainchar.Character) error
}

type DecoHoleService struct {
	featureRepo featureStateRepo
	charRepo    charRepoForDeco
	gameDataMgr decoHoleGameData
	buffs       activeBuffs
	logger      *zap.Logger
	rng         *rand.Rand
	rngMu       sync.Mutex
	showMu      sync.Mutex
}

type decoHoleGameData interface {
	GetDecoHole(id int) *models.DecoHoleTemplate
	GetDecoShow(id int) *models.DecoShowTemplate
	GetDecoRune(id int) *models.DecoRuneTemplate
}

func NewDecoHoleService(
	featureRepo featureStateRepo,
	charRepo charRepoForDeco,
	gameData decoHoleGameData,
	logger *zap.Logger,
) *DecoHoleService {
	return &DecoHoleService{
		featureRepo: featureRepo,
		charRepo:    charRepo,
		gameDataMgr: gameData,
		logger:      logger,
		rng:         rand.New(rand.NewSource(randSeed())),
	}
}

func randSeed() int64 {
	return time.Now().UnixNano()
}

func (s *DecoHoleService) loadState(ctx context.Context, charID int64) (*DecoHoleState, error) {
	states, err := s.featureRepo.ListCharacterFeatureStates(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("deco_hole: load feature state: %w", err)
	}
	for _, st := range states {
		if st == nil || st.FeatureKey != domainfeature.FeatureDecoHole {
			continue
		}
		return s.withLevels(decodeDecoHoleState(charID, st.State)), nil
	}
	return s.withLevels(s.bootstrapState(charID)), nil
}

func (s *DecoHoleService) bootstrapState(charID int64) *DecoHoleState {
	return bootstrapStateStatic(charID)
}

func (s *DecoHoleService) saveState(ctx context.Context, charID int64, state *DecoHoleState) error {
	encoded := encodeDecoHoleState(state)
	return s.featureRepo.UpsertCharacterFeatureState(ctx, &domainfeature.CharacterFeatureState{
		CharacterID: charID,
		FeatureKey:  domainfeature.FeatureDecoHole,
		State:       encoded,
	})
}

type DecoHoleLevelResult struct {
	State           *DecoHoleState
	SpentDecoSilver int64
	DecoSilverAfter int64
	SpentMoney      int64
	MoneyAfter      int64
}

func (s *DecoHoleService) AddDecoHoleLevel(ctx context.Context, charID int64, position int) (*DecoHoleLevelResult, error) {
	if position < decoHolePositionMin || position > decoHolePositionMax {
		return nil, ErrDecoHoleInvalidPosition
	}

	s.showMu.Lock()
	defer s.showMu.Unlock()
	char, err := s.charRepo.FindByID(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("deco_hole: load character: %w", err)
	}

	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, err
	}

	hole, ok := state.Positions[position]
	if !ok {
		return nil, ErrDecoHoleInvalidPosition
	}

	tpl := s.gameDataMgr.GetDecoHole(int(hole.Hid))
	if tpl == nil {
		return &DecoHoleLevelResult{State: state}, nil
	}

	nextID := int(tpl.NextID)
	if nextID <= 0 {
		return &DecoHoleLevelResult{State: state}, nil
	}

	nextTpl := s.gameDataMgr.GetDecoHole(nextID)
	if nextTpl == nil {
		return &DecoHoleLevelResult{State: state}, nil
	}

	silver, money := int(tpl.CostNum), int(tpl.CostSil)
	if char.DecoSilver < silver {
		return nil, ErrDecoHoleInsufficientSil
	}
	if char.MoneyBind < int64(money) {
		return nil, ErrDecoHoleInsufficientMoney
	}
	if err := s.payForLevel(ctx, char, silver, money); err != nil {
		return nil, err
	}
	result := &DecoHoleLevelResult{
		State:           state,
		SpentDecoSilver: int64(silver),
		DecoSilverAfter: int64(char.DecoSilver),
		SpentMoney:      int64(money),
		MoneyAfter:      char.MoneyBind,
	}
	if !s.levelSucceeds(int(tpl.Rate), s.luckOf(ctx, charID)) {
		return result, nil
	}

	hole.Hid = int64(nextID)
	hole.level = int(nextTpl.Level)
	hole.ShowLvl = min(max(hole.ShowLvl, firstLook), highestLook(int(nextTpl.Level)))

	if saveErr := s.saveState(ctx, charID, state); saveErr != nil {
		return nil, fmt.Errorf("deco_hole: persist state: %w", saveErr)
	}
	return result, nil
}

func (s *DecoHoleService) payForLevel(ctx context.Context, char *domainchar.Character, silver, money int) error {
	if silver <= 0 && money <= 0 {
		return nil
	}
	if err := char.DeductCurrency(domainchar.CurrencyDecoSilver, max(silver, 0)); err != nil {
		return ErrDecoHoleInsufficientSil
	}
	char.MoneyBind -= int64(max(money, 0))
	if err := s.charRepo.Update(ctx, char); err != nil {
		return fmt.Errorf("deco_hole: persist character after deduction: %w", err)
	}
	return nil
}

func (s *DecoHoleService) levelSucceeds(rate, luck int) bool {
	if rate <= 0 {
		return true
	}
	s.rngMu.Lock()
	defer s.rngMu.Unlock()
	return s.rng.Intn(100) < rate+luck
}

func (s *DecoHoleService) GetDecoHoleState(ctx context.Context, charID int64) (*DecoHoleState, error) {
	return s.loadState(ctx, charID)
}

func DecoHoleStateToWire(charID int64, state *DecoHoleState) map[string]interface{} {
	if state == nil {
		return map[string]interface{}{}
	}
	wire := make(map[string]interface{}, len(state.Positions))
	for pos, hole := range state.Positions {
		wire[strconv.Itoa(pos)] = holeToWire(charID, hole)
	}
	return wire
}

func holeToWire(charID int64, h *HolePosition) map[string]interface{} {
	if h == nil {
		return map[string]interface{}{}
	}
	row := map[string]interface{}{
		"activeFlag": withRunePlaces(h.ActiveFlag, h.level),
		"cid":        strconv.FormatInt(charID, 10),
		"did":        strconv.FormatInt(h.Did, 10),
		"hid":        strconv.FormatInt(h.Hid, 10),
		"id":         strconv.FormatInt(h.ID, 10),
		"isShow":     strconv.Itoa(h.IsShow),
		"n":          strconv.Itoa(h.N),
		"position":   strconv.Itoa(h.Position),
		"showLvl":    strconv.Itoa(max(h.ShowLvl, firstLook)),
	}
	for i := 0; i < 16; i++ {
		row["r"+strconv.Itoa(i+1)] = strconv.Itoa(h.R[i])
	}
	return row
}

func decodeDecoHoleState(charID int64, raw map[string]interface{}) *DecoHoleState {
	state := &DecoHoleState{Positions: make(map[int]*HolePosition, decoHolePositionMax)}
	posMap, _ := raw["positions"].(map[string]interface{})
	if posMap == nil {
		return bootstrapStateStatic(charID)
	}
	for posKey, posVal := range posMap {
		posNum, err := strconv.Atoi(posKey)
		if err != nil || posNum < decoHolePositionMin || posNum > decoHolePositionMax {
			continue
		}
		m, ok := posVal.(map[string]interface{})
		if !ok {
			continue
		}
		hole := &HolePosition{Position: posNum}
		if v, ok := intFromAny(m["id"]); ok {
			hole.ID = int64(v)
		}
		if v, ok := intFromAny(m["hid"]); ok {
			hole.Hid = int64(v)
		}
		if v, ok := intFromAny(m["did"]); ok {
			hole.Did = int64(v)
		}
		if v, ok := intFromAny(m["isShow"]); ok {
			hole.IsShow = v
		}
		if v, ok := intFromAny(m["n"]); ok {
			hole.N = v
		}
		if v, ok := intFromAny(m["showLvl"]); ok {
			hole.ShowLvl = min(v, thirdLook)
		}
		if s, ok := m["activeFlag"].(string); ok {
			hole.ActiveFlag = s
		}
		if hole.ActiveFlag == "" {
			hole.ActiveFlag = "{r:{},s:{}}"
		}
		for i := 0; i < 16; i++ {
			key := "r" + strconv.Itoa(i+1)
			if v, ok := intFromAny(m[key]); ok {
				hole.R[i] = v
			}
		}
		state.Positions[posNum] = hole
	}
	for pos := decoHolePositionMin; pos <= decoHolePositionMax; pos++ {
		if _, exists := state.Positions[pos]; !exists {
			base := [decoHolePositionMax]int{1, 2, 3, 4}
			state.Positions[pos] = &HolePosition{
				Cid:        charID,
				Hid:        int64(base[pos-1]),
				Position:   pos,
				ActiveFlag: "{r:{},s:{}}",
			}
		}
	}
	return state
}

func bootstrapStateStatic(charID int64) *DecoHoleState {
	state := &DecoHoleState{Positions: make(map[int]*HolePosition, decoHolePositionMax)}
	baseIDs := [decoHolePositionMax]int{1, 2, 3, 4}
	for idx, baseID := range baseIDs {
		pos := idx + 1
		state.Positions[pos] = &HolePosition{
			ID:         0,
			Cid:        charID,
			Did:        0,
			Hid:        int64(baseID),
			IsShow:     0,
			N:          0,
			Position:   pos,
			ShowLvl:    0,
			ActiveFlag: "{r:{},s:{}}",
		}
	}
	return state
}

func encodeDecoHoleState(state *DecoHoleState) map[string]interface{} {
	if state == nil {
		return map[string]interface{}{}
	}
	positions := make(map[string]interface{}, len(state.Positions))
	for pos, hole := range state.Positions {
		if hole == nil {
			continue
		}
		m := map[string]interface{}{
			"id":         hole.ID,
			"hid":        hole.Hid,
			"did":        hole.Did,
			"isShow":     hole.IsShow,
			"n":          hole.N,
			"showLvl":    hole.ShowLvl,
			"activeFlag": hole.ActiveFlag,
		}
		for i := 0; i < 16; i++ {
			m["r"+strconv.Itoa(i+1)] = hole.R[i]
		}
		positions[strconv.Itoa(pos)] = m
	}
	return map[string]interface{}{"positions": positions}
}

func intFromAny(v interface{}) (int, bool) {
	switch typed := v.(type) {
	case int:
		return typed, true
	case int32:
		return int(typed), true
	case int64:
		return int(typed), true
	case float32:
		return int(typed), true
	case float64:
		return int(typed), true
	}
	return 0, false
}
