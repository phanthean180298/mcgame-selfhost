// Ranks of the pet arena and the weekly award. Players are ranked by rating inside their level group.
// The first request of a new week, Monday 00:00, notes everyone's rank and starts the winning streaks again,
// before any fight of that week. The award is the one the client's panel shows: a base by level group times
// 1.02 for every rank above 200, paid once in pet arena points. An
// award not collected is replaced by the next one.
package petarena

import (
	"context"
	"errors"
	"fmt"
	"math"
	"sort"

	"mcgame-server/internal/domain/petarena"
	"mcgame-server/internal/domain/rewardbook"
	"mcgame-server/internal/gamedata/models"

	"go.uber.org/zap"
)

const (
	entryWeek   = "week"
	entryGroup  = "rid"
	awardGroup  = "awardRid"
	awardPaid   = "awardPaid"
	noRank      = -1
	lastAwarded = 200
	awardGrowth = 1.02
	everyone    = 1000000
	shownRows   = 50
)

var (
	groupFields = []rewardbook.Field{rewardbook.Number("points", "Điểm gốc", 0, 100_000)}
	groupAwards = rewardbook.New(rewardbook.Table{
		Key: "pet_arena_week", Group: rewardbook.GroupGoal, Title: "Đấu trường pet: điểm thưởng tuần", Shown: true,
		Note:   "Số này là của hạng 200, mỗi hạng cao hơn nhân thêm 1,02.",
		Labels: []string{"Nhóm cấp 1", "Nhóm cấp 2", "Nhóm cấp 3", "Nhóm cấp 4", "Nhóm cấp 5", "Nhóm cấp 6"}, Fields: groupFields,
		Rows: rewardbook.Rows(groupFields, []float64{40}, []float64{60}, []float64{80}, []float64{100}, []float64{120}, []float64{140}),
	})

	ErrNoAward   = errors.New("no pet arena award to collect")
	ErrAwardPaid = errors.New("pet arena award already collected")
)

type standing struct {
	entry   *petarena.Entry
	ranking *petarena.ArenaRanking
}

func (s *Service) weeklyAward(group, rank int) int {
	if group < 0 || group >= len(s.rules.awards.Rows()) || rank < 0 || rank >= lastAwarded {
		return 0
	}
	return int(math.Round(s.rules.awards.Row(group)["points"] * math.Pow(awardGrowth, float64(lastAwarded-1-rank))))
}

func groupOf(entry *petarena.Entry) int {
	if raw, ok := entry.ConfData[entryGroup]; ok {
		return int(petNumber(raw))
	}
	return noGroup
}

func (s *Service) weekName() string {
	now := s.now().In(models.GameTimezone)
	return now.AddDate(0, 0, -((int(now.Weekday()) + 6) % 7)).Format(arenaDayTemplate)
}

func (s *Service) standings(ctx context.Context) (map[int][]standing, error) {
	entries, err := s.arenaRepo.ListEntries(ctx, s.config.Season, everyone)
	if err != nil {
		return nil, err
	}
	rankings, err := s.arenaRepo.GetTopRankings(ctx, s.config.Season, everyone, 0)
	if err != nil {
		return nil, err
	}
	entered := make(map[int64]*petarena.Entry, len(entries))
	for _, entry := range entries {
		entered[entry.CharacterID] = entry
	}
	groups := map[int][]standing{}
	for _, ranking := range rankings {
		if entry := entered[ranking.CharacterID]; entry != nil {
			groups[groupOf(entry)] = append(groups[groupOf(entry)], standing{entry, ranking})
		}
	}
	for _, rows := range groups {
		sort.SliceStable(rows, func(i, j int) bool {
			if rows[i].ranking.Rating != rows[j].ranking.Rating {
				return rows[i].ranking.Rating > rows[j].ranking.Rating
			}
			return rows[i].entry.CharacterID < rows[j].entry.CharacterID
		})
	}
	return groups, nil
}

func (s *Service) rollWeek(ctx context.Context) error {
	week := s.weekName()
	if s.week == week {
		return nil
	}
	groups, err := s.standings(ctx)
	if err != nil {
		return fmt.Errorf("pet arena: start the week: %w", err)
	}
	for group, rows := range groups {
		for rank, row := range rows {
			if err := s.closeWeek(ctx, row, group, rank, week); err != nil {
				return fmt.Errorf("pet arena: close the week of %d: %w", row.entry.CharacterID, err)
			}
		}
	}
	s.week = week
	return nil
}

func (s *Service) closeWeek(ctx context.Context, row standing, group, rank int, week string) error {
	if row.entry.ConfData[entryWeek] == week {
		return nil
	}
	row.ranking.WinStreak, row.ranking.MaxWinStreak = 0, 0
	if err := s.arenaRepo.SaveRanking(ctx, row.ranking); err != nil {
		return err
	}
	row.entry.LastRank = rank
	row.entry.ConfData[entryWeek] = week
	row.entry.ConfData[awardGroup] = group
	row.entry.ConfData[awardPaid] = false
	return s.arenaRepo.SaveEntry(ctx, row.entry)
}

func (s *Service) ClaimWeekAward(ctx context.Context, charID int64) (award, total int, err error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.rollWeek(ctx); err != nil {
		return 0, 0, err
	}
	entry, err := s.entryToday(ctx, charID)
	if err != nil {
		return 0, 0, err
	}
	if entry.ConfData[awardPaid] == true {
		return 0, 0, ErrAwardPaid
	}
	raw, noted := entry.ConfData[awardGroup]
	award = s.weeklyAward(int(petNumber(raw)), entry.LastRank)
	if !noted || award == 0 {
		return 0, 0, ErrNoAward
	}
	entry.ConfData[awardPaid] = true
	if err := s.arenaRepo.SaveEntry(ctx, entry); err != nil {
		return 0, 0, err
	}
	if total, err = s.creditPoints(ctx, charID, award); err != nil {
		entry.ConfData[awardPaid] = false
		if undo := s.arenaRepo.SaveEntry(ctx, entry); undo != nil {
			s.logger.Error("pet arena award marked but not paid", zap.Int64("character_id", charID), zap.Int("award", award), zap.Error(undo))
		}
		return 0, 0, err
	}
	return award, total, nil
}

func (s *Service) creditPoints(ctx context.Context, charID int64, points int) (int, error) {
	wallet, ok := s.charRepo.(goldRepository)
	if !ok {
		return 0, errors.New("pet arena: points cannot be paid")
	}
	char, err := s.owner(ctx, charID)
	if err != nil {
		return 0, err
	}
	if err := char.AddCurrency(s.rules.currency, points); err != nil {
		return 0, fmt.Errorf("pet arena: pay points: %w", err)
	}
	if err := wallet.Update(ctx, char); err != nil {
		return 0, fmt.Errorf("pet arena: pay points: %w", err)
	}
	total, _ := char.GetGameCurrencyTotal(s.rules.currency)
	return total, nil
}
