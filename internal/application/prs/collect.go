// Open-sourced by BaoLT

// Real-soul collecting. The panel text sets the frame: a collect may give a fragment;
// a paid collect without one gives oracle crystals (Kết Tinh Thần Dụ); six at once cost
// 888 gold and always hold one fragment. A free collect spends one collect dew (Lộ Thu
// Thập); players without dew keep five free ones a day. The chances are those of the panel
// text: 10 percent free, 20 percent paid. The five free ones, the crystals and
// stones of a miss, and the even draw between fragments are guesses.
package prs

import (
	"context"
	"errors"
	"fmt"
	"sort"

	domainchar "mcgame-server/internal/domain/character"

	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const (
	goldCollectCost       = 148
	goldCollectThreeCost  = 888
	goldCollectSixQty     = 6
	freeChipPercent       = 10
	goldChipPercent       = 20
	missCrystals          = 60
	missStones            = 60
	freeCollectDailyLimit = 5
	dayLayout             = "2006-01-02"
)

var (
	ErrInsufficientGold = errors.New("Không đủ vàng")
	ErrFreeCollectLimit = errors.New("Không có Lộ Thu Thập và đã hết 5 lượt miễn phí hôm nay")
	ErrNoChipPool       = errors.New("Không có mảnh vỡ trong kho dữ liệu")
)

var chipDrawWeights = map[int]int{
	1:  1,
	2:  1,
	3:  1,
	4:  1,
	5:  1,
	6:  1,
	7:  1,
	8:  1,
	9:  1,
	10: 1,
}

type weightedChip struct {
	id     int
	weight int
}

func (s *Service) drawPool() ([]weightedChip, int) {
	ids := make([]int, 0, len(chipDrawWeights))
	for id := range chipDrawWeights {
		ids = append(ids, id)
	}
	sort.Ints(ids)
	pool := make([]weightedChip, 0, len(ids))
	total := 0
	for _, id := range ids {
		weight := chipDrawWeights[id]
		if weight <= 0 {
			continue
		}
		if s.gameData == nil || s.gameData.GetPrsChip(id) == nil {
			continue
		}
		pool = append(pool, weightedChip{id: id, weight: weight})
		total += weight
	}
	return pool, total
}

func (s *Service) drawChip() (int, bool) {
	pool, total := s.drawPool()
	if total <= 0 {
		return 0, false
	}
	roll := s.rng.Intn(total)
	for _, wc := range pool {
		roll -= wc.weight
		if roll < 0 {
			return wc.id, true
		}
	}
	return pool[len(pool)-1].id, true
}

func (s *Service) chipTableID(chipID int) int {
	if tpl := s.gameData.GetPrsChip(chipID); tpl != nil {
		return tpl.TableID()
	}
	return 0
}

func (s *Service) today() string {
	return s.nowFn().In(models.GameTimezone).Format(dayLayout)
}

func (s *Service) FreeCollect(ctx context.Context, charID int64) (*State, []ChipReward, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, total := s.drawPool(); total <= 0 {
		return nil, nil, ErrNoChipPool
	}
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, nil, err
	}
	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return nil, nil, err
	}
	if char.DeductCurrency(domainchar.CurrencyRealSoulWater, 1) != nil {
		if err := s.useDailyFree(state); err != nil {
			return nil, nil, err
		}
	}
	rewards, err := s.collect(state, char, domainchar.CurrencyRealSoulStone, missStones, 1, freeChipPercent, false)
	if err != nil {
		return nil, nil, err
	}
	if err := s.saveBoth(ctx, char, state); err != nil {
		return nil, nil, err
	}
	return state, rewards, nil
}

func (s *Service) useDailyFree(state *State) error {
	if today := s.today(); state.FreeCollectDay != today {
		state.FreeCollectDay = today
		state.FreeCollectN = 0
	}
	if state.FreeCollectN >= freeCollectDailyLimit {
		return ErrFreeCollectLimit
	}
	state.FreeCollectN++
	return nil
}

func (s *Service) collect(state *State, char *domainchar.Character, missCurrency, missAmount, times, chance int, sure bool) ([]ChipReward, error) {
	chips := 0
	for i := 0; i < times; i++ {
		last := sure && i == times-1 && chips == 0
		if last || s.rng.Intn(100) < chance {
			chips++
			continue
		}
		if err := char.AddCurrency(missCurrency, missAmount); err != nil {
			return nil, err
		}
	}
	return s.applyDraws(state, chips)
}

func (s *Service) saveBoth(ctx context.Context, char *domainchar.Character, state *State) error {
	if err := s.charRepo.Update(ctx, char); err != nil {
		return fmt.Errorf("prs: save balances: %w", err)
	}
	if err := s.saveState(ctx, char.ID, state); err != nil {
		s.logger.Error("prs: balances saved but the fragment bag was not",
			zap.Int64("char_id", char.ID), zap.Error(err))
		return err
	}
	return nil
}

func (s *Service) GoldCollect(ctx context.Context, charID int64) (*State, []ChipReward, error) {
	return s.goldCollect(ctx, charID, goldCollectCost, 1)
}

func (s *Service) GoldCollectThree(ctx context.Context, charID int64) (*State, []ChipReward, error) {
	return s.goldCollect(ctx, charID, goldCollectThreeCost, goldCollectSixQty)
}

func (s *Service) goldCollect(ctx context.Context, charID int64, cost, qty int) (*State, []ChipReward, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, total := s.drawPool(); total <= 0 {
		return nil, nil, ErrNoChipPool
	}
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, nil, err
	}
	char, err := s.loadChar(ctx, charID)
	if err != nil {
		return nil, nil, err
	}
	if char.Gold < int64(cost) {
		return nil, nil, ErrInsufficientGold
	}
	char.Gold -= int64(cost)
	rewards, err := s.collect(state, char, domainchar.CurrencyRealSoulCrystal, missCrystals, qty, goldChipPercent, qty > 1)
	if err != nil {
		return nil, nil, err
	}
	if err := s.saveBoth(ctx, char, state); err != nil {
		return nil, nil, err
	}
	return state, rewards, nil
}

func (s *Service) applyDraws(state *State, qty int) ([]ChipReward, error) {
	rewards := make([]ChipReward, 0, qty)
	for i := 0; i < qty; i++ {
		chipID, ok := s.drawChip()
		if !ok {
			return nil, ErrNoChipPool
		}
		if !addChipToBag(state.ChipBag, chipID, 1) {
			return nil, ErrChipBagFull
		}
		rewards = append(rewards, ChipReward{TableID: s.chipTableID(chipID), ID: chipID, Num: 1})
	}
	return mergeRewards(rewards), nil
}

func mergeRewards(rewards []ChipReward) []ChipReward {
	if len(rewards) <= 1 {
		return rewards
	}
	index := map[int]int{}
	merged := make([]ChipReward, 0, len(rewards))
	for _, r := range rewards {
		if pos, ok := index[r.ID]; ok {
			merged[pos].Num += r.Num
			continue
		}
		index[r.ID] = len(merged)
		merged = append(merged, r)
	}
	return merged
}
