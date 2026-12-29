// What the pet arena panels show: the own row with the opponents ranked around it, the two top lists of
// a level group, and last week's ranks of every group. The client adds one to every rank.
package petarena

import (
	"context"
	"errors"
	"fmt"
	"sort"
)

func (s *Service) GetEnemies(ctx context.Context, charID int64) ([]map[string]interface{}, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.rollWeek(ctx); err != nil {
		return nil, err
	}
	entry, err := s.entryToday(ctx, charID)
	if errors.Is(err, ErrNotEntered) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	owner, err := s.owner(ctx, charID)
	if err != nil {
		return nil, err
	}
	if group := levelGroup(owner.Level); group != groupOf(entry) {
		entry.ConfData[entryGroup] = group
		if err := s.arenaRepo.SaveEntry(ctx, entry); err != nil {
			return nil, err
		}
	}
	groups, err := s.standings(ctx)
	if err != nil {
		return nil, err
	}
	rows := groups[groupOf(entry)]
	own := len(rows)
	for rank, row := range rows {
		if row.entry.CharacterID == charID {
			own = rank
		}
	}
	first := max(0, min(own-shownRows/2, len(rows)-shownRows))
	result := make([]map[string]interface{}, 0, shownRows)
	for rank := first; rank < min(first+shownRows, len(rows)); rank++ {
		shown := s.panelRow(ctx, rows[rank], rank)
		if rank == own {
			shown["max"], shown["today"], shown["cd"] = entry.MaxFights, entry.UsedFights, entry.CooldownEndsAtMS
			shown["lrank"], shown["rid"] = entry.LastRank, groupOf(entry)
			shown["maxCombo"], shown["pnt"] = rows[rank].ranking.MaxWinStreak, rows[rank].ranking.Rating
		}
		result = append(result, shown)
	}
	return result, nil
}

func (s *Service) panelRow(ctx context.Context, row standing, rank int) map[string]interface{} {
	name := fmt.Sprintf("%d", row.entry.CharacterID)
	if owner, err := s.owner(ctx, row.entry.CharacterID); err == nil {
		name = fmt.Sprintf("[%d]%s", owner.Level, owner.Name)
	}
	return map[string]interface{}{
		"name": name, "tName": row.entry.TeamName, "cid": row.entry.CharacterID, "rank": rank,
		"win": row.ranking.Wins, "total": row.ranking.Wins + row.ranking.Losses,
	}
}

func (s *Service) GetArenaRankPayload(ctx context.Context, charID int64) (map[string]interface{}, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.rollWeek(ctx); err != nil {
		return nil, err
	}
	owner, err := s.owner(ctx, charID)
	if err != nil {
		return nil, err
	}
	groups, err := s.standings(ctx)
	if err != nil {
		return nil, err
	}
	rows := groups[levelGroup(owner.Level)]
	ranks := make([]map[string]interface{}, 0, shownRows)
	for rank, row := range rows[:min(shownRows, len(rows))] {
		shown := s.rankRow(ctx, row)
		shown["rank"], shown["pnt"] = rank, row.ranking.Rating
		shown["win"], shown["total"] = row.ranking.Wins, row.ranking.Wins+row.ranking.Losses
		ranks = append(ranks, shown)
	}
	sort.SliceStable(rows, func(i, j int) bool { return rows[i].ranking.MaxWinStreak > rows[j].ranking.MaxWinStreak })
	streaks := make([]map[string]interface{}, 0, shownRows)
	for _, row := range rows[:min(shownRows, len(rows))] {
		shown := s.rankRow(ctx, row)
		shown["combo"], shown["maxCombo"] = row.ranking.MaxWinStreak, row.ranking.MaxWinStreak
		streaks = append(streaks, shown)
	}
	return map[string]interface{}{"r": ranks, "c": streaks}, nil
}

func (s *Service) rankRow(ctx context.Context, row standing) map[string]interface{} {
	shown := map[string]interface{}{"name": fmt.Sprintf("%d", row.entry.CharacterID), "tName": row.entry.TeamName}
	if owner, err := s.owner(ctx, row.entry.CharacterID); err == nil {
		shown["name"], shown["level"] = owner.Name, owner.Level
	}
	return shown
}

func (s *Service) LastWeekRanks(ctx context.Context) ([]interface{}, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.rollWeek(ctx); err != nil {
		return nil, err
	}
	entries, err := s.arenaRepo.ListEntries(ctx, s.config.Season, everyone)
	if err != nil {
		return nil, err
	}
	sort.SliceStable(entries, func(i, j int) bool { return entries[i].LastRank < entries[j].LastRank })
	groups := make([][]interface{}, len(groupLevels))
	for _, entry := range entries {
		raw, noted := entry.ConfData[awardGroup]
		group := int(petNumber(raw))
		if !noted || group < 0 || group >= len(groups) || entry.LastRank < 0 || entry.LastRank >= shownRows {
			continue
		}
		owner, err := s.owner(ctx, entry.CharacterID)
		if err != nil {
			continue
		}
		groups[group] = append(groups[group], map[string]interface{}{
			"rank": entry.LastRank, "name": owner.Name, "tName": entry.TeamName, "level": owner.Level,
		})
	}
	result := make([]interface{}, len(groups))
	for group, rows := range groups {
		result[group] = append([]interface{}{}, rows...)
	}
	return result, nil
}
