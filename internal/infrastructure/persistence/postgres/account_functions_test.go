// Database tests for accounts, login history and restoring a deleted item. Always rolled back.
package postgres

import (
	"context"
	"errors"
	"testing"
	"time"

	"go.uber.org/zap"

	"mcgame-server/internal/domain/auth"
	"mcgame-server/internal/infrastructure/adminhttp"
	pkgerrors "mcgame-server/pkg/errors"
)

func TestAccounts_RegisterReadBanAndPhone(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		repo := NewAccountRepository(db)
		account := auth.NewHashedAccount("zz_account", "$2a$hash", "a@example.test")
		if created, err := repo.Register(ctx, account, "0900000001"); err != nil || !created {
			t.Fatalf("register: %v %v", created, err)
		}
		same := auth.NewHashedAccount("ZZ_ACCOUNT", "$2a$hash", "")
		if created, err := repo.Register(ctx, same, "0900000002"); err != nil || created {
			t.Fatalf("a name differing only by case was accepted: %v", err)
		}
		if phone, err := repo.Phone(ctx, "zz_account"); err != nil || phone != "0900000001" {
			t.Fatalf("phone = %q, %v", phone, err)
		}
		hour := time.Hour
		account.Ban("cheating", &hour)
		if err := repo.Update(ctx, account); err != nil {
			t.Fatal(err)
		}
		byName, err := repo.FindByUsername(ctx, "zz_account")
		if err != nil || !byName.IsBannedNow() || byName.HasSecondaryPassword() {
			t.Fatalf("by name: %+v, %v", byName, err)
		}
		if byID, err := repo.FindByID(ctx, account.ID); err != nil || byID.BanReason != "cheating" {
			t.Fatalf("by id: %+v, %v", byID, err)
		}
		if _, err := repo.FindByUsername(ctx, "zz_nobody"); !errors.Is(err, pkgerrors.ErrAccountNotFound) {
			t.Fatalf("unknown name: %v", err)
		}
		if err := repo.RecordLogin(ctx, "zz_account", "", false, "wrong_password"); err != nil {
			t.Fatal(err)
		}
	})
}

func TestRestoreDeletedItem_OnceOnly(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		logs := NewPlayerLogRepository(db, zap.NewNop())
		charID, itemID := seedTrader(t, ctx, db, "zz_restore", 0)
		queryInt(t, ctx, db, "delete from player.character_items where id = $1 returning id", itemID)
		ledgerID := queryInt(t, ctx, db, "select max(id) from player.item_ledger where item_id = $1 and action = 'delete'", itemID)

		if _, err := logs.RestoreDeletedItem(ctx, ledgerID, charID); err != nil {
			t.Fatal(err)
		}
		if got := queryInt(t, ctx, db, "select count(*) from player.character_items where character_id = $1", charID); got != 1 {
			t.Fatalf("items = %d, want 1", got)
		}
		if _, err := logs.RestoreDeletedItem(ctx, ledgerID, charID); !errors.Is(err, adminhttp.ErrRestoreRefused) {
			t.Fatalf("second restore: %v", err)
		}
	})
}
