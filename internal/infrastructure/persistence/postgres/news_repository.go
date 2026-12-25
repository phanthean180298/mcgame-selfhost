// Announcements that are due (application/announce) and published posts of the web page (accounthttp).
package postgres

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"

	"mcgame-server/internal/application/announce"
)

type NewsRepository struct {
	db *Database
}

func NewNewsRepository(db *Database) *NewsRepository { return &NewsRepository{db: db} }

func (r *NewsRepository) Claim(ctx context.Context) ([]announce.Message, error) {
	rows, err := r.db.pool.Query(ctx, "select coalesce(send_id, 0), kind, body from public.claim_announcements()")
	if err != nil {
		return nil, fmt.Errorf("take due announcements: %w", err)
	}
	messages, err := pgx.CollectRows(rows, pgx.RowToStructByPos[announce.Message])
	if err != nil {
		return nil, fmt.Errorf("take due announcements: %w", err)
	}
	return messages, nil
}

func (r *NewsRepository) Sent(ctx context.Context, sendID int64, reached int) error {
	if _, err := r.db.pool.Exec(ctx, "select public.mark_announcement_sent($1, $2)", sendID, reached); err != nil {
		return fmt.Errorf("mark announcement %d: %w", sendID, err)
	}
	return nil
}

func (r *NewsRepository) PublishedPosts(ctx context.Context, kind, slug string, limit, offset int) ([]byte, error) {
	var posts []byte
	err := r.db.pool.QueryRow(ctx, "select public.published_site_posts(nullif($1, ''), nullif($2, ''), $3, $4)", kind, slug, limit, offset).Scan(&posts)
	if err != nil {
		return nil, fmt.Errorf("read published posts: %w", err)
	}
	return posts, nil
}
