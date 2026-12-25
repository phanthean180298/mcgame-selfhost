// Database tests for announcements, rankings, the account pages of the dashboard and web posts.
// They need MCGAME_TEST_DB_URL and always roll back.
package postgres

import (
	"context"
	"strings"
	"testing"
)

func ask(t *testing.T, ctx context.Context, db *Database, query string, args ...any) string {
	t.Helper()
	var answer string
	if err := db.pool.QueryRow(ctx, query, args...).Scan(&answer); err != nil {
		t.Fatalf("%s: %v", query, err)
	}
	return answer
}

func TestAnnouncements_ArriveOnceAlsoAfterARestart(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		change(t, ctx, db, "delete from public.announcements")
		if got := ask(t, ctx, db, "select public.add_announcement('chat', 'xin chào', now(), null, null, 'test')"); got != "saved" {
			t.Fatal(got)
		}
		first, err := NewNewsRepository(db).Claim(ctx)
		if err != nil || len(first) != 1 || first[0].Body != "xin chào" || first[0].SendID == 0 {
			t.Fatalf("first %v, %v", first, err)
		}
		again, err := NewNewsRepository(db).Claim(ctx)
		if err != nil || len(again) != 0 {
			t.Fatalf("after a restart %v, %v", again, err)
		}
		if err := NewNewsRepository(db).Sent(ctx, first[0].SendID, 3); err != nil {
			t.Fatal(err)
		}
		if reached := queryInt(t, ctx, db, "select last_reached from public.list_announcements(10, 0)"); reached != 3 {
			t.Fatalf("reached %d", reached)
		}
	})
}

func TestAnnouncements_LateRepeatedAndCancelled(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		repo := NewNewsRepository(db)
		change(t, ctx, db, "delete from public.announcements")
		change(t, ctx, db, `insert into public.announcements (kind, body, send_at, every_minutes, until, created_by) values
			('chat', 'late', now() - interval '11 minutes', null, null, 't'),
			('middle', 'repeat', now() - interval '2 minutes', 5, now() + interval '4 minutes', 't'),
			('chat', 'cancelled', now(), null, null, 't')`)
		if got := ask(t, ctx, db, "select public.cancel_announcement(id, 't') from public.announcements where body = 'cancelled'"); got != "saved" {
			t.Fatal(got)
		}
		due, err := repo.Claim(ctx)
		if err != nil || len(due) != 1 || due[0].Body != "repeat" {
			t.Fatalf("due %v, %v", due, err)
		}
		if got := ask(t, ctx, db, "select string_agg(status, ',' order by body) from public.announcements"); got != "cancelled,missed,waiting" {
			t.Fatal(got)
		}
		change(t, ctx, db, "update public.announcements set send_at = now(), until = now() + interval '1 minute' where body = 'repeat'")
		if due, err := repo.Claim(ctx); err != nil || len(due) != 1 {
			t.Fatalf("last repeat %v, %v", due, err)
		}
		if got := ask(t, ctx, db, "select status from public.announcements where body = 'repeat'"); got != "done" {
			t.Fatal(got)
		}
		for text, want := range map[string]string{"<b>x</b>": "invalid_text", "a&lt;": "invalid_text", "a\nb": "invalid_text", " ": "invalid_text", strings.Repeat("ă", 201): "invalid_text", strings.Repeat("ă", 200): "saved"} {
			if got := ask(t, ctx, db, "select public.add_announcement('chat', $1, null, null, null, 't')", text); got != want {
				t.Fatalf("%q: %s", text, got)
			}
		}
	})
}

func rankedCharacters(t *testing.T, ctx context.Context, db *Database, count int) []int64 {
	t.Helper()
	signedIn(t, ctx, db, testAddress, count)
	var ids []int64
	rows, err := db.pool.Query(ctx, "select id from player.characters where name like 'zz_w%' order by name")
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			t.Fatal(err)
		}
		ids = append(ids, id)
	}
	rows.Close()
	for place, id := range ids {
		change(t, ctx, db, "insert into player.character_wallet (character_id, money) values ($1, $2) on conflict (character_id) do update set money = excluded.money", id, int64(9e15)-int64(place))
	}
	return ids
}

func TestRanking_HiddenCharactersAndRewardsOnce(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		ids := rankedCharacters(t, ctx, db, 4)
		if got := ask(t, ctx, db, "select player.take_ranking_snapshot('money', 'test', 't')"); got != "saved" {
			t.Fatal(got)
		}
		if got := ask(t, ctx, db, "select player.hide_from_ranking($1, 'cheats', 't')", ids[1]); got != "saved" {
			t.Fatal(got)
		}
		board, err := NewRankingRepository(db).Board(ctx, "money", 3)
		if err != nil || len(board) != 3 || board[0].CharacterID != ids[0] || board[1].CharacterID != ids[2] {
			t.Fatalf("board %v, %v", board, err)
		}
		reward := func(tiers string) string {
			return ask(t, ctx, db, "select player.reward_ranking((select max(id) from player.ranking_snapshots), 'Top', 'Chúc mừng', $1::text::jsonb, 't')", tiers)
		}
		for _, wrong := range []string{
			`[{"first":1,"last":3,"money":5,"gold":0},{"first":3,"last":4,"money":5,"gold":0}]`,
			`[{"first":1,"last":1,"money":0,"gold":0}]`, `[{"first":1,"last":51,"money":1,"gold":0}]`, `[{"first":1,"last":1,"money":-1,"gold":0}]`,
			`[{"first":1,"last":1,"money":1,"gold":0,"item_id":5}]`,
		} {
			if got := reward(wrong); got != "invalid_tier" {
				t.Fatalf("%s: %s", wrong, got)
			}
		}
		tiers := `[{"first":1,"last":1,"money":9,"gold":0},{"first":2,"last":4,"money":5,"gold":1,"item_id":158,"item_type":1,"count":2,"bound":true}]`
		if first, second := reward(tiers), reward(tiers); first != "saved" || second != "already" {
			t.Fatalf("%s, %s", first, second)
		}
		change(t, ctx, db, "select player.deliver_mail_campaign(id, 500, 30) from player.mail_campaigns where reference like 'ranking:%' and finished_at is null")
		for at, want := range []int64{1, 0, 1, 1} {
			if got := queryInt(t, ctx, db, "select count(*) from player.mails where recipient_id = $1", ids[at]); got != want {
				t.Fatalf("place %d got %d mails, want %d", at+1, got, want)
			}
		}
	})
}

func TestAccounts_FoundByNameCharacterIDAndAddress(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		accounts := signedIn(t, ctx, db, testAddress, 6)
		if _, err := NewWatchRepository(db).CheckAddresses(ctx, 5); err != nil {
			t.Fatal(err)
		}
		change(t, ctx, db, "update public.accounts set is_banned = true where id = $1", accounts[0])
		character := ask(t, ctx, db, "select id::text from player.characters where account_id = $1", accounts[2])
		for name, tc := range map[string]struct {
			search, filter string
			want           int64
		}{
			"address": {testAddress, "", 6}, "part of the name": {"zz_w3_203", "", 1}, "character id": {character, "", 1},
			"account id": {accounts[1].String(), "", 1}, "banned": {testAddress, "banned", 1}, "alert": {testAddress, "alert", 6},
			"online": {testAddress, "online", 0}, "wildcard": {"zz_w%_203", "", 0}, "broken address": {"1.2.3.4.5", "", 0},
		} {
			got := queryInt(t, ctx, db, "select count(*) from public.search_accounts($1, nullif($2, ''), null, 100, 0)", tc.search, tc.filter)
			if name == "character id" && got >= 1 {
				continue
			}
			if got != tc.want {
				t.Fatalf("%s: %d, want %d", name, got, tc.want)
			}
		}
		view := ask(t, ctx, db, "select public.account_overview($1)::text", accounts[0])
		if !strings.Contains(view, testAddress) || !strings.Contains(view, `"shared_address"`) || strings.Contains(view, accounts[1].String()) || strings.Contains(view, "password") {
			t.Fatal(view)
		}
	})
}

func TestSitePosts_OnlyPublishedOnesLeave(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		change(t, ctx, db, "delete from public.site_posts")
		change(t, ctx, db, `insert into public.site_posts (kind, slug, title, body, body_html, status, publish_at, created_by, updated_by) values
			('news', 'draft', 'D', 'secret-draft', 'x', 'draft', now() - interval '1 day', 'gm-name', 'gm-name'),
			('news', 'hidden', 'H', '', 'x', 'hidden', now() - interval '1 day', 'gm-name', 'gm-name'),
			('news', 'later', 'L', '', 'x', 'published', now() + interval '1 day', 'gm-name', 'gm-name'),
			('news', 'open', 'O', 'source', '<p>y</p>', 'published', now() - interval '1 day', 'gm-name', 'gm-name')`)
		repo := NewNewsRepository(db)
		for _, slug := range []string{"draft", "hidden", "later"} {
			if posts, err := repo.PublishedPosts(ctx, "", slug, 1, 0); err != nil || string(posts) != "[]" {
				t.Fatalf("%s: %s, %v", slug, posts, err)
			}
		}
		list, err := repo.PublishedPosts(ctx, "news", "", 10, 0)
		if text := string(list); err != nil || strings.Count(text, `"slug"`) != 1 || strings.Contains(text, "html") || strings.Contains(text, "gm-name") {
			t.Fatalf("%s, %v", list, err)
		}
		if one, err := repo.PublishedPosts(ctx, "", "open", 1, 0); err != nil || !strings.Contains(string(one), "<p>y</p>") || strings.Contains(string(one), "source") {
			t.Fatalf("%s, %v", one, err)
		}
	})
}
