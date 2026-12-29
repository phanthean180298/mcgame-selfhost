// Entering the pet arena and fighting in it. Both sides send their whole team into one automatic fight, in
// which every pet follows the orders of its owner, and both may watch the film of it afterwards.
// A fight that is not over after the last round is won by the defender. The original points of a single
// fight are not in the client, so a fight only moves the rating that decides the rank.
package petarena

import (
	"context"
	"errors"
	"fmt"

	"mcgame-server/internal/domain/petarena"

	pkgerrors "mcgame-server/pkg/errors"

	"go.uber.org/zap"
)

func (s *Service) RegisterArenaEntry(ctx context.Context, charID int64, teamName string, confData map[string]interface{}) (*petarena.Entry, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.rollWeek(ctx); err != nil {
		return nil, err
	}
	owner, err := s.owner(ctx, charID)
	if err != nil {
		return nil, err
	}
	petIDs, err := s.checkTeam(ctx, owner, confData)
	if err != nil {
		return nil, err
	}
	if err := s.SetBattlePet(ctx, charID, petIDs[0]); err != nil {
		return nil, err
	}
	entry, err := s.entryToday(ctx, charID)
	if errors.Is(err, ErrNotEntered) {
		entry = &petarena.Entry{CharacterID: charID, Season: s.config.Season, LastRank: noRank}
		s.startDay(entry)
		entry.ConfData[entryWeek] = s.week
	} else if err != nil {
		return nil, err
	}
	if entry.TeamName == "" || teamName != keepTeamName {
		entry.TeamName = teamName
	}
	entry.ConfData[entryTeam] = petarena.CleanTeam(confData, firstPlace, lastPlace)
	entry.ConfData[entryGroup] = levelGroup(owner.Level)
	return entry, s.arenaRepo.SaveEntry(ctx, entry)
}

func (s *Service) Team(ctx context.Context, charID int64) (map[string]interface{}, error) {
	entry, err := s.arenaRepo.GetEntry(ctx, charID, s.config.Season)
	if errors.Is(err, pkgerrors.ErrNotFound) || (err == nil && entry == nil) {
		return map[string]interface{}{}, nil
	}
	if err != nil {
		return nil, fmt.Errorf("pet arena: read team: %w", err)
	}
	conf, _ := entry.ConfData[entryTeam].(map[string]interface{})
	if conf == nil {
		conf = map[string]interface{}{}
	}
	return conf, nil
}

type side struct {
	entry   *petarena.Entry
	ranking *petarena.ArenaRanking
}

func (s *Service) Fight(ctx context.Context, attackerID int64, defenderID int64) (*petarena.ArenaBattle, *petarena.BattleResult, error) {
	if attackerID == defenderID {
		return nil, nil, ErrNoOpponent
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := s.rollWeek(ctx); err != nil {
		return nil, nil, err
	}
	attacker, defender, err := s.sides(ctx, attackerID, defenderID)
	if err != nil {
		return nil, nil, err
	}
	match, err := s.teamFight(ctx, attacker.entry, defender.entry)
	if err != nil {
		return nil, nil, err
	}
	won := match.Result == petarena.TeamWon
	change := s.simulator.RatingChange(attacker.ranking.Rating, defender.ranking.Rating, won)
	battle := s.battleRecord(attacker.ranking, defender.ranking, change, won)
	battle.Film = match.Film
	if won {
		attacker.ranking.RecordWin(change)
		defender.ranking.RecordLoss(change)
	} else {
		attacker.ranking.RecordLoss(change)
		defender.ranking.RecordWin(change)
	}
	attacker.entry.UsedFights++
	attacker.entry.CooldownEndsAtMS = s.now().Add(fightWait).UnixMilli()
	if err := s.arenaRepo.SaveEntry(ctx, attacker.entry); err != nil {
		return nil, nil, err
	}
	if err := s.arenaRepo.SaveBattle(ctx, battle); err != nil {
		return nil, nil, err
	}
	for _, ranking := range []*petarena.ArenaRanking{attacker.ranking, defender.ranking} {
		if err := s.arenaRepo.SaveRanking(ctx, ranking); err != nil {
			return nil, nil, fmt.Errorf("pet arena: save ranking: %w", err)
		}
	}
	s.logger.Info("Arena battle completed", zap.Int64("attacker_id", attackerID),
		zap.Int64("defender_id", defenderID), zap.Bool("attacker_won", won), zap.Int("rating_change", change))
	return battle, &petarena.BattleResult{AttackerWon: won, AttackerRatingChange: change, DefenderRatingChange: change}, nil
}

func (s *Service) sides(ctx context.Context, attackerID, defenderID int64) (attacker, defender side, err error) {
	if attacker.entry, err = s.entryToday(ctx, attackerID); err != nil {
		return attacker, defender, err
	}
	if err = s.mayFight(attacker.entry); err != nil {
		return attacker, defender, err
	}
	other, err := s.arenaRepo.GetEntry(ctx, defenderID, s.config.Season)
	if err != nil || other == nil || groupOf(other) != groupOf(attacker.entry) {
		return attacker, defender, ErrNoOpponent
	}
	defender.entry = other
	if attacker.ranking, err = s.arenaRepo.GetOrCreateRanking(ctx, attackerID, s.config.Season); err != nil {
		return attacker, defender, err
	}
	defender.ranking, err = s.arenaRepo.GetOrCreateRanking(ctx, defenderID, s.config.Season)
	return attacker, defender, err
}

func (s *Service) teamFight(ctx context.Context, attacker, defender *petarena.Entry) (petarena.Match, error) {
	if s.stage == nil {
		return petarena.Match{}, errors.New("pet arena: fights not configured")
	}
	teams := make([][]petarena.Member, 0, 2)
	for _, entry := range []*petarena.Entry{attacker, defender} {
		owner, err := s.owner(ctx, entry.CharacterID)
		if err != nil {
			return petarena.Match{}, err
		}
		conf, _ := entry.ConfData[entryTeam].(map[string]interface{})
		team, err := s.arenaTeam(ctx, owner, conf)
		if errors.Is(err, ErrNoDuelPet) && entry == defender {
			return petarena.Match{}, ErrNoOpponent
		}
		if err != nil {
			return petarena.Match{}, err
		}
		teams = append(teams, team)
	}
	return s.stage.PlayPets(teams[0], teams[1])
}

func (s *Service) battleRecord(attacker, defender *petarena.ArenaRanking, change int, won bool) *petarena.ArenaBattle {
	battle := &petarena.ArenaBattle{
		AttackerID: attacker.CharacterID, DefenderID: defender.CharacterID,
		AttackerRatingBefore: attacker.Rating, DefenderRatingBefore: defender.Rating,
		RatingChange: change, Season: s.config.Season, CreatedAt: s.now(),
	}
	if attacker.PetID != nil {
		battle.AttackerPetID = *attacker.PetID
	}
	if defender.PetID != nil {
		battle.DefenderPetID = *defender.PetID
	}
	winner := defender.CharacterID
	if won {
		winner = attacker.CharacterID
	}
	battle.WinnerID = &winner
	return battle
}
