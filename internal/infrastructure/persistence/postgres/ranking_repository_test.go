package postgres

import (
	"context"
	"testing"
)

func TestRanking_LeavesOutGMsAndBannedAccounts(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		const top = 9_000_000_000_000_000
		rich, _ := seedTrader(t, ctx, db, "zz_rank_a", top)
		gm, _ := seedTrader(t, ctx, db, "zz_rank_gm", top+1)
		queryInt(t, ctx, db, "update player.characters set gm_level = 1 where id = $1 returning id", gm)
		banned := seedOtherAccount(t, ctx, db, "zz_rank_ban")
		queryInt(t, ctx, db, `insert into player.character_wallet (character_id, money) values ($1, $2)
			on conflict (character_id) do update set money = excluded.money returning character_id`, banned, int64(top+2))
		queryInt(t, ctx, db, "with u as (update public.accounts set is_banned = true where username = 'zz_rank_ban' returning 1) select count(*) from u")

		repo := NewRankingRepository(db)
		board, err := repo.Board(ctx, "money", 10)
		if err != nil || len(board) == 0 || board[0].CharacterID != rich || board[0].Value != top {
			t.Fatalf("money board %+v, %v", board, err)
		}
		queryInt(t, ctx, db, "with u as (update public.accounts set ban_expiry = now() - interval '1 hour' where username = 'zz_rank_ban' returning 1) select count(*) from u")
		if board, err = repo.Board(ctx, "money", 1); err != nil || len(board) != 1 || board[0].CharacterID != banned {
			t.Fatalf("after the ban ended %+v, %v", board, err)
		}

		achievement := queryInt(t, ctx, db, "select id from data.data_tbl_achievement where award > 0 order by id limit 1")
		award := queryInt(t, ctx, db, "select award::bigint from data.data_tbl_achievement where id = $1", achievement)
		queryInt(t, ctx, db, `insert into player.character_achievements (character_id, achievement_id, target, is_completed)
			values ($1, $2, 1, true) returning id`, rich, achievement)
		for _, category := range []string{"exp", "pop", "achPoint"} {
			board, err := repo.Board(ctx, category, 10)
			if err != nil {
				t.Fatalf("%s: %v", category, err)
			}
			if category == "achPoint" && (len(board) == 0 || board[0].Value < award) {
				t.Fatalf("achievement board %+v, want at least %d", board, award)
			}
		}
	})
}
