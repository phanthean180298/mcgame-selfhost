package postgres

import (
	"context"
	"errors"
	"testing"
	"time"

	"mcgame-server/internal/application/support"
)

func TestModeration_MuteEndsByItself(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		player := seedOtherAccount(t, ctx, db, "zz_mute")
		var account string
		if err := db.pool.QueryRow(ctx, "select account_id::text from player.characters where id = $1", player).Scan(&account); err != nil {
			t.Fatal(err)
		}
		repo := NewModerationRepository(db)
		for _, step := range []struct {
			until time.Time
			muted bool
		}{{time.Now().Add(time.Hour), true}, {time.Now().Add(-time.Hour), false}, {time.Now().Add(time.Hour), true}} {
			if err := repo.SetMute(ctx, account, step.until, "spam", "a@b"); err != nil {
				t.Fatal(err)
			}
			if mute, err := repo.ActiveMute(ctx, account); err != nil || (mute != nil) != step.muted {
				t.Fatalf("until %v: %v %v", step.until, mute, err)
			}
		}
		if err := repo.DeleteMute(ctx, account); err != nil {
			t.Fatal(err)
		}
		if mute, err := repo.ActiveMute(ctx, account); err != nil || mute != nil {
			t.Fatalf("after unmute: %v %v", mute, err)
		}
	})
}

func TestSupport_LimitsAndAnswersOnce(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		player := seedOtherAccount(t, ctx, db, "zz_support")
		seedOtherAccount(t, ctx, db, "zz_bad")
		repo := NewModerationRepository(db)
		if err := repo.Create(ctx, player, support.KindReport, "chửi", "nobody'; --"); !errors.Is(err, support.ErrNoTarget) {
			t.Fatalf("unknown player: %v", err)
		}
		if err := repo.Create(ctx, player, support.KindReport, "chửi", "ZZ_BAD"); err != nil {
			t.Fatal(err)
		}
		for range support.MaxOpen - 1 {
			if err := repo.Create(ctx, player, support.KindQuestion, "mất đồ", ""); err != nil {
				t.Fatal(err)
			}
		}
		if err := repo.Create(ctx, player, support.KindQuestion, "nữa", ""); !errors.Is(err, support.ErrTooMany) {
			t.Fatalf("over the limit: %v", err)
		}
		request := queryInt(t, ctx, db, "select min(id) from player.support_requests where character_id = $1", player)
		delivery, err := repo.Answer(ctx, request, "Đã xử lý", "a@b")
		if err != nil || delivery.RecipientID != player || delivery.MailID == 0 {
			t.Fatalf("answer %+v, %v", delivery, err)
		}
		if _, err := repo.Answer(ctx, request, "Lần hai", "a@b"); !errors.Is(err, support.ErrAnswered) {
			t.Fatalf("second answer: %v", err)
		}
		if mails := queryInt(t, ctx, db, "select count(*) from player.mails where recipient_id = $1", player); mails != 1 {
			t.Fatalf("mails = %d", mails)
		}
	})
}
