// Database tests for shared addresses, alerts and warning mails.
// They need MCGAME_TEST_DB_URL and always roll back.
package postgres

import (
	"context"
	"fmt"
	"testing"

	"github.com/google/uuid"
)

const testAddress = "203.0.113.77"

func signedIn(t *testing.T, ctx context.Context, db *Database, address string, count int) []uuid.UUID {
	t.Helper()
	var ids []uuid.UUID
	for i := range count {
		id, name := uuid.New(), fmt.Sprintf("zz_w%d_%s", i, address)
		change(t, ctx, db, "insert into public.accounts (id, username, password_hash) values ($1, $2, 'x')", id, name)
		change(t, ctx, db, "insert into player.characters (account_id, name, class_id) values ($1, $2, 1)", id, name)
		if err := NewAccountRepository(db).RecordLogin(ctx, name, address, true, ""); err != nil {
			t.Fatal(err)
		}
		ids = append(ids, id)
	}
	return ids
}

func alertsOf(t *testing.T, ctx context.Context, db *Database, address string) int64 {
	t.Helper()
	return queryInt(t, ctx, db, "select count(*) from public.player_alerts where address = $1::text::inet", address)
}

func TestWatch_SixAccountsMakeOneAlert(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		repo := NewWatchRepository(db)
		signedIn(t, ctx, db, testAddress, 6)
		signedIn(t, ctx, db, "203.0.113.78", 5)
		signedIn(t, ctx, db, "10.1.2.3", 6)
		for range 3 {
			if _, err := repo.CheckAddresses(ctx, 5); err != nil {
				t.Fatal(err)
			}
		}
		if six, five, own := alertsOf(t, ctx, db, testAddress), alertsOf(t, ctx, db, "203.0.113.78"), alertsOf(t, ctx, db, "10.1.2.3"); six != 1 || five != 0 || own != 0 {
			t.Fatalf("six accounts %d, five %d, own network %d", six, five, own)
		}
	})
}

func TestWatch_PassedAndBlockedAddresses(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		repo := NewWatchRepository(db)
		signedIn(t, ctx, db, testAddress, 6)
		change(t, ctx, db, "select public.set_address_rule($1, 'pass', null, 'cafe', 'test')", testAddress)
		if _, err := repo.CheckAddresses(ctx, 5); err != nil || alertsOf(t, ctx, db, testAddress) != 0 {
			t.Fatalf("a passed address was reported, %v", err)
		}
		if passed, err := repo.PassedAddresses(ctx); err != nil || !passed[testAddress] {
			t.Fatalf("passed %v, %v", passed, err)
		}
		change(t, ctx, db, "select public.set_address_rule($1, 'block', 2, 'attack', 'test')", testAddress)
		for address, want := range map[string]bool{testAddress: true, "203.0.113.78": false, "": false} {
			if got, err := repo.IsBlocked(ctx, address); err != nil || got != want {
				t.Fatalf("%q blocked %v, %v", address, got, err)
			}
		}
		change(t, ctx, db, "update public.address_rules set until = now() - interval '1 second' where kind = 'block'")
		if got, err := repo.IsBlocked(ctx, testAddress); err != nil || got {
			t.Fatalf("blocked after the end: %v, %v", got, err)
		}
	})
}

func TestWatch_OneMailADayAndNoneInTheFirstWeek(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		repo := NewWatchRepository(db)
		account := signedIn(t, ctx, db, testAddress, 1)[0]
		change(t, ctx, db, "update public.alert_mail_rules set record_until = null, is_enabled = true")
		raise := func() {
			t.Helper()
			if err := repo.RaiseAlert(ctx, "bot", account.String(), 60, []byte(`{"steady_minutes":20}`)); err != nil {
				t.Fatal(err)
			}
		}
		raise()
		if letters, err := repo.ClaimLetters(ctx); err != nil || len(letters) != 0 {
			t.Fatalf("first week: %+v, %v", letters, err)
		}
		change(t, ctx, db, "update public.alert_mail_rules set record_until = now()")
		letters, err := repo.ClaimLetters(ctx)
		if err != nil || len(letters) != 1 || letters[0].CharacterID == 0 || letters[0].Subject == "" {
			t.Fatalf("%+v, %v", letters, err)
		}
		if err := repo.LetterSent(ctx, letters[0].ID); err != nil {
			t.Fatal(err)
		}
		change(t, ctx, db, "update public.player_alerts set status = 'handled', decided_at = now() - interval '8 days' where account_id = $1", account)
		raise()
		if again, err := repo.ClaimLetters(ctx); err != nil || len(again) != 0 {
			t.Fatalf("a second mail on the same day: %+v, %v", again, err)
		}
		change(t, ctx, db, "update public.alert_mails set created_at = now() - interval '25 hours'")
		if next, err := repo.ClaimLetters(ctx); err != nil || len(next) != 1 {
			t.Fatalf("the next day: %+v, %v", next, err)
		}
	})
}

func TestWatch_ADecidedAlertStaysQuietForAWeek(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		repo := NewWatchRepository(db)
		signedIn(t, ctx, db, testAddress, 6)
		if raised, err := repo.CheckAddresses(ctx, 5); err != nil || raised < 1 {
			t.Fatalf("raised %d, %v", raised, err)
		}
		change(t, ctx, db, "select public.decide_player_alert(id, 'handled', '', 'test') from public.player_alerts where address = $1::text::inet", testAddress)
		if _, err := repo.CheckAddresses(ctx, 5); err != nil || alertsOf(t, ctx, db, testAddress) != 1 {
			t.Fatalf("reported again at once, %v", err)
		}
		change(t, ctx, db, "update public.player_alerts set decided_at = now() - interval '8 days'")
		if _, err := repo.CheckAddresses(ctx, 5); err != nil || alertsOf(t, ctx, db, testAddress) != 2 {
			t.Fatalf("not reported after a week, %v", err)
		}
	})
}

func TestWatch_ClosingAnAccountErasesItsTraces(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		repo := NewWatchRepository(db)
		account := signedIn(t, ctx, db, testAddress, 6)[0]
		if _, err := repo.CheckAddresses(ctx, 5); err != nil {
			t.Fatal(err)
		}
		if err := repo.RaiseAlert(ctx, "bot", account.String(), 60, []byte("{}")); err != nil {
			t.Fatal(err)
		}
		change(t, ctx, db, "update public.accounts set closed_at = now() - interval '200 days' where id = $1", account)
		change(t, ctx, db, "select public.erase_closed_accounts(180)")
		if left := queryInt(t, ctx, db, `select (select count(*) from public.login_history where account_id = $1)
			+ (select count(*) from public.player_alerts where account_id = $1 or evidence -> 'accounts' ? $1::uuid::text)`, account); left != 0 {
			t.Fatalf("%d traces left", left)
		}
	})
}
