// Database tests for accounts, login history and restoring a deleted item. Always rolled back.
package postgres

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
	"go.uber.org/zap"

	appaccount "mcgame-server/internal/application/account"
	"mcgame-server/internal/domain/auth"
	"mcgame-server/internal/infrastructure/adminhttp"
	pkgerrors "mcgame-server/pkg/errors"
)

func enrolment(phoneKey string) appaccount.Enrolment {
	return appaccount.Enrolment{PhoneKey: phoneKey, Sealed: []byte{1, 2}, DocumentsVersion: "test"}
}

func TestAccounts_PlayTimeExportCloseAndErase(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		repo := NewAccountRepository(db)
		account := auth.NewHashedAccount("zz_account", "$2a$hash", "")
		if created, err := repo.Register(ctx, account, enrolment("key-1")); err != nil || !created {
			t.Fatalf("register: %v %v", created, err)
		}
		if sealed, err := repo.SealedIdentity(ctx, account.ID); err != nil || len(sealed) != 2 {
			t.Fatalf("identity %v, %v", sealed, err)
		}
		if sealed, err := repo.SealedIdentity(ctx, uuid.New()); err != nil || sealed != nil {
			t.Fatalf("unknown account: %v, %v", sealed, err)
		}
		for want := 40; want <= 80; want += 40 {
			totals, err := repo.AddPlayTime(ctx, map[uuid.UUID]int{account.ID: 40, uuid.New(): 5})
			if err != nil || len(totals) != 1 || totals[account.ID] != want {
				t.Fatalf("play time %v, %v", totals, err)
			}
		}
		if played, err := repo.PlayTime(ctx, account.ID); err != nil || played != 80 {
			t.Fatalf("played %d, %v", played, err)
		}
		if data, err := repo.Export(ctx, account.ID); err != nil || !strings.Contains(string(data), "zz_account") {
			t.Fatalf("export %s, %v", data, err)
		}
		if err := repo.Close(ctx, account.ID); err != nil {
			t.Fatal(err)
		}
		if err := repo.Close(ctx, account.ID); !errors.Is(err, pkgerrors.ErrAccountNotFound) {
			t.Fatalf("closed twice: %v", err)
		}
		if _, err := repo.FindByUsername(ctx, "zz_account"); !errors.Is(err, pkgerrors.ErrAccountNotFound) {
			t.Fatalf("a closed account was found: %v", err)
		}
		if _, err := db.pool.Exec(ctx, "select public.erase_closed_accounts(180)"); err != nil {
			t.Fatal(err)
		}
		if sealed, _ := repo.SealedIdentity(ctx, account.ID); sealed == nil {
			t.Fatal("erased before six months")
		}
	})
}

func TestAccounts_RegisterReadBanAndPhone(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		repo := NewAccountRepository(db)
		account := auth.NewHashedAccount("zz_account", "$2a$hash", "a@example.test")
		if created, err := repo.Register(ctx, account, enrolment("key-1")); err != nil || !created {
			t.Fatalf("register: %v %v", created, err)
		}
		same := auth.NewHashedAccount("ZZ_ACCOUNT", "$2a$hash", "")
		if created, err := repo.Register(ctx, same, enrolment("key-2")); err != nil || created {
			t.Fatalf("a name differing only by case was accepted: %v", err)
		}
		if phone, err := repo.PhoneKey(ctx, "zz_account"); err != nil || phone != "key-1" {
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
