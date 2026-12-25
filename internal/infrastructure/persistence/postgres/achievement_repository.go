// Open-sourced by BaoLT

// PostgreSQL achievement repository persists per-character progress rows.
// All queries dispatch through schema-qualified player.* functions.
package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	domainachievement "mcgame-server/internal/domain/achievement"
	pkgerrors "mcgame-server/pkg/errors"

	"github.com/jackc/pgx/v5"
)

type AchievementRepository struct {
	db *Database
}

func NewAchievementRepository(db *Database) *AchievementRepository {
	return &AchievementRepository{db: db}
}

func (r *AchievementRepository) GetProgressByCharacter(ctx context.Context, characterID int64) ([]*domainachievement.Progress, error) {
	rows, err := r.db.pool.Query(ctx, "select * from player.list_character_achievements($1)", characterID)
	if err != nil {
		return nil, pkgerrors.Wrap(err, "failed to query character achievements")
	}
	defer rows.Close()

	progressRows := make([]*domainachievement.Progress, 0)
	for rows.Next() {
		progress, scanErr := scanAchievementProgress(rows)
		if scanErr != nil {
			return nil, scanErr
		}
		progressRows = append(progressRows, progress)
	}

	if err := rows.Err(); err != nil {
		return nil, pkgerrors.Wrap(err, "failed to iterate character achievements")
	}

	return progressRows, nil
}

func (r *AchievementRepository) Facts(ctx context.Context, characterID int64) (map[string]int64, error) {
	rows, err := r.db.pool.Query(ctx, "select fact, val from player.achievement_facts($1)", characterID)
	if err != nil {
		return nil, pkgerrors.Wrap(err, "failed to read achievement facts")
	}
	facts := make(map[string]int64)
	var fact string
	var value int64
	if _, err := pgx.ForEachRow(rows, []any{&fact, &value}, func() error { facts[fact] = value; return nil }); err != nil {
		return nil, pkgerrors.Wrap(err, "failed to read achievement facts")
	}
	return facts, nil
}

func (r *AchievementRepository) Counts(ctx context.Context, characterID int64) ([]domainachievement.Count, error) {
	rows, err := r.db.pool.Query(ctx, "select kind, subject, n from player.list_achievement_counts($1)", characterID)
	if err != nil {
		return nil, pkgerrors.Wrap(err, "failed to read achievement counts")
	}
	counts, err := pgx.CollectRows(rows, pgx.RowToStructByPos[domainachievement.Count])
	if err != nil {
		return nil, pkgerrors.Wrap(err, "failed to read achievement counts")
	}
	return counts, nil
}

func (r *AchievementRepository) AddCounts(ctx context.Context, characterID int64, counts []domainachievement.Count, oldestDay int64) error {
	payload, err := json.Marshal(counts)
	if err != nil {
		return pkgerrors.Wrap(err, "failed to encode achievement counts")
	}
	if _, err := r.db.pool.Exec(ctx, "select player.add_achievement_counts($1, $2, $3)", characterID, string(payload), oldestDay); err != nil {
		return pkgerrors.Wrap(err, "failed to add achievement counts")
	}
	return nil
}

func (r *AchievementRepository) Finish(ctx context.Context, characterID int64, achievementIDs []int, at time.Time) ([]int, error) {
	rows, err := r.db.pool.Query(ctx, "select player.finish_character_achievements($1, $2, $3)", characterID, achievementIDs, at)
	if err != nil {
		return nil, pkgerrors.Wrap(err, "failed to finish achievements")
	}
	finished, err := pgx.CollectRows(rows, pgx.RowTo[int])
	if err != nil {
		return nil, pkgerrors.Wrap(err, "failed to finish achievements")
	}
	return finished, nil
}

func (r *AchievementRepository) SetClaimed(ctx context.Context, characterID, achievementID int64, claimed bool) (bool, error) {
	var changed bool
	if err := r.db.pool.QueryRow(ctx, "select player.claim_character_achievement($1, $2, $3)", characterID, achievementID, claimed).Scan(&changed); err != nil {
		return false, pkgerrors.Wrap(err, "failed to claim achievement")
	}
	return changed, nil
}

type achievementProgressScanner interface {
	Scan(dest ...interface{}) error
}

func scanAchievementProgress(scanner achievementProgressScanner) (*domainachievement.Progress, error) {
	progress := &domainachievement.Progress{}
	var completedAt *time.Time
	var claimedAt *time.Time

	err := scanner.Scan(
		&progress.ID,
		&progress.CharacterID,
		&progress.AchievementID,
		&progress.Progress,
		&progress.Target,
		&progress.IsCompleted,
		&progress.IsClaimed,
		&completedAt,
		&claimedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fmt.Errorf("achievement progress not found")
		}
		return nil, pkgerrors.Wrap(err, "failed to scan achievement progress")
	}

	progress.CompletedAt = completedAt
	progress.ClaimedAt = claimedAt
	return progress, nil
}
