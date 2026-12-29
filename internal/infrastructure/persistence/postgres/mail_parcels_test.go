// Database tests for mails with things. The tests with many writers at once commit, so they run only on
// a throwaway copy of the schema named by MCGAME_TEST_SCRATCH_DB_URL; the others roll back.
package postgres

import (
	"context"
	"errors"
	"os"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"mcgame-server/internal/application/mail"
	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/item"

	"github.com/jackc/pgx/v5/pgxpool"
)

func inNestedTx(t *testing.T, ctx context.Context, db *Database, run func(ctx context.Context) error) error {
	t.Helper()
	tx, _ := db.pool.current(ctx)
	nested, err := tx.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if err := run(context.WithValue(ctx, txKey{db.pool.Pool}, nested)); err != nil {
		_ = nested.Rollback(ctx)
		return err
	}
	return nested.Commit(ctx)
}

func walletOf(t *testing.T, ctx context.Context, db *Database, id int64) (int64, int64) {
	t.Helper()
	return queryInt(t, ctx, db, "select money from player.character_wallet where character_id = $1", id),
		queryInt(t, ctx, db, "select gold from player.character_wallet where character_id = $1", id)
}

func seedRow(t *testing.T, ctx context.Context, db *Database, sql string, args ...any) int64 {
	t.Helper()
	return queryInt(t, ctx, db, sql, args...)
}

func oneItem(id int64) grant.Taken {
	return grant.Taken{Item: &item.Item{ID: id, StackCount: 1}}
}

func listOne(t *testing.T, ctx context.Context, repo *MailRepository, recipient, id int64) *mail.Mail {
	t.Helper()
	found, err := repo.List(ctx, recipient, id, 1)
	if err != nil || len(found) != 1 {
		t.Fatalf("mail %d of %d: %v, %v", id, recipient, found, err)
	}
	return found[0]
}

func placed(m *mail.Mail, slot int) []*item.Item {
	if m.Kept.Item == nil {
		return nil
	}
	it := *m.Kept.Item
	it.SlotIndex = slot
	return []*item.Item{&it}
}

func TestParcel_ThingMoneyAndPayment(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		a, thing := seedTrader(t, ctx, db, "zz_parcel_a", 100)
		b, _ := seedTrader(t, ctx, db, "zz_parcel_b", 50)
		seedRow(t, ctx, db, `with u as (update player.character_items set star_level = 4, properties = '{"hole1": 77}' where id = $1 returning 1) select count(*) from u`, thing)
		repo := NewMailRepository(db)
		send := func(parcel mail.Parcel, taken grant.Taken) (sent *mail.Sent, err error) {
			err = inNestedTx(t, ctx, db, func(ctx context.Context) error {
				sent, err = repo.SendParcel(ctx, a, "zz_parcel_b", "Đồ", "Xem nhé", parcel, taken)
				return err
			})
			return sent, err
		}
		if _, err := send(mail.Parcel{Money: 101}, grant.Taken{}); !errors.Is(err, grant.ErrTooPoor) {
			t.Fatalf("more than the wallet: %v", err)
		}
		if _, err := send(mail.Parcel{ItemID: thing}, grant.Taken{Item: &item.Item{ID: thing, StackCount: 9}}); !errors.Is(err, grant.ErrItemChanged) {
			t.Fatalf("other count: %v", err)
		}
		if _, err := send(mail.Parcel{CodMoney: 5}, grant.Taken{}); !errors.Is(err, mail.ErrInvalidGift) {
			t.Fatalf("nothing carried: %v", err)
		}
		if mails := queryInt(t, ctx, db, "select count(*) from player.mails where sender_id = $1", a); mails != 0 {
			t.Fatalf("%d mails left by refused parcels", mails)
		}
		sent, err := send(mail.Parcel{Money: 60, ItemID: thing, CodMoney: 45}, oneItem(thing))
		if err != nil {
			t.Fatal(err)
		}
		if money, _ := walletOf(t, ctx, db, a); money != 40 {
			t.Fatalf("the sender has %d", money)
		}
		if left := queryInt(t, ctx, db, "select count(*) from player.character_items where character_id = $1", a); left != 0 {
			t.Fatalf("the sender still has %d things", left)
		}
		got := listOne(t, ctx, repo, b, sent.MailID)
		if got.Money != 60 || got.CodMoney != 45 || got.Kept.Item == nil || got.Kept.Item.StarLevel != 4 || got.Kept.Item.Properties["hole1"] != 77.0 {
			t.Fatalf("listed %+v, thing %+v", got, got.Kept.Item)
		}
		cheap := *got
		cheap.CodMoney = 1
		if err := inNestedTx(t, ctx, db, func(ctx context.Context) error { _, err := repo.Claim(ctx, &cheap, placed(got, 3)); return err }); !errors.Is(err, mail.ErrPayment) {
			t.Fatalf("other price: %v", err)
		}
		things := placed(got, 3)
		payment, err := repo.Claim(ctx, got, things)
		if err != nil || payment == nil || payment.RecipientID != a {
			t.Fatalf("payment %+v, %v", payment, err)
		}
		if money, _ := walletOf(t, ctx, db, b); money != 65 {
			t.Fatalf("the recipient has %d, want 50 + 60 - 45", money)
		}
		if star := queryInt(t, ctx, db, "select star_level from player.character_items where id = $1 and character_id = $2 and slot_index = 3", things[0].ID, b); star != 4 {
			t.Fatalf("star level %d", star)
		}
		if _, err := repo.Claim(ctx, got, placed(got, 4)); !errors.Is(err, mail.ErrClaimed) {
			t.Fatalf("second claim: %v", err)
		}
		if _, err := repo.Claim(ctx, listOne(t, ctx, repo, a, payment.MailID), nil); err != nil {
			t.Fatal(err)
		}
		if money, _ := walletOf(t, ctx, db, a); money != 85 {
			t.Fatalf("the sender has %d, want 100 - 60 + 45", money)
		}
		if deleted, returned, err := repo.Delete(ctx, []int64{sent.MailID}, b); err != nil || len(deleted) != 1 || len(returned) != 0 {
			t.Fatalf("a claimed mail gave back %v, %v, %v", deleted, returned, err)
		}
	})
}

func TestParcel_TooPoorForThePaymentKeepsTheMail(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		a, thing := seedTrader(t, ctx, db, "zz_parcel_a", 0)
		b, _ := seedTrader(t, ctx, db, "zz_parcel_b", 10)
		repo := NewMailRepository(db)
		sent, err := repo.SendParcel(ctx, a, "zz_parcel_b", "", "", mail.Parcel{ItemID: thing, CodMoney: 11}, oneItem(thing))
		if err != nil {
			t.Fatal(err)
		}
		got := listOne(t, ctx, repo, b, sent.MailID)
		err = inNestedTx(t, ctx, db, func(ctx context.Context) error { _, err := repo.Claim(ctx, got, placed(got, 3)); return err })
		if !errors.Is(err, grant.ErrTooPoor) {
			t.Fatalf("got %v", err)
		}
		if again := listOne(t, ctx, repo, b, sent.MailID); again.Claimed {
			t.Fatal("the mail counts as claimed")
		}
	})
}

func TestParcel_PetGoesAndComesBack(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		a, _ := seedTrader(t, ctx, db, "zz_parcel_a", 0)
		b, _ := seedTrader(t, ctx, db, "zz_parcel_b", 0)
		one := seedRow(t, ctx, db, `insert into player.character_pets (character_id, template_id, name, level, grow_rate, property) values ($1, 5, 'Mèo', 33, 1.25, '{"skill1": 9}') returning id`, a)
		repo, pets := NewMailRepository(db), NewPetRepository(db)
		sent, err := repo.SendParcel(ctx, a, "zz_parcel_b", "", "", mail.Parcel{PetID: one}, grant.Taken{})
		if err != nil {
			t.Fatal(err)
		}
		if left := queryInt(t, ctx, db, "select count(*) from player.character_pets where id = $1", one); left != 0 {
			t.Fatal("the pet is still there")
		}
		if got := listOne(t, ctx, repo, b, sent.MailID); got.Kept.Pet == nil || got.Kept.Pet.Name != "Mèo" || got.Kept.Pet.GrowRate != 1.25 {
			t.Fatalf("listed %+v", got.Kept.Pet)
		}
		deleted, returned, err := repo.Delete(ctx, []int64{sent.MailID}, b)
		if err != nil || len(deleted) != 1 || len(returned) != 1 || returned[0].RecipientID != a {
			t.Fatalf("deleted %v, returned %v, %v", deleted, returned, err)
		}
		if away := queryInt(t, ctx, db, "select count(*) from player.mails where returned_from = $1", sent.MailID); away != 1 {
			t.Fatalf("%d mails back", away)
		}
		back := listOne(t, ctx, repo, a, returned[0].MailID)
		if back.SenderID != 0 {
			t.Fatal("the mail back must come from the system")
		}
		if _, err := repo.Claim(ctx, back, nil); err != nil {
			t.Fatal(err)
		}
		home, err := pets.FindByID(ctx, one)
		if err != nil || home.CharacterID != a || home.Level != 33 || home.Property["skill1"] != 9.0 {
			t.Fatalf("pet %+v, %v", home, err)
		}
	})
}

func TestParcel_ExpiredGoesBackOnce(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		a, thing := seedTrader(t, ctx, db, "zz_parcel_a", 30)
		_, _ = seedTrader(t, ctx, db, "zz_parcel_b", 0)
		repo := NewMailRepository(db)
		sent, err := repo.SendParcel(ctx, a, "zz_parcel_b", "", "", mail.Parcel{ItemID: thing, Money: 30, CodGold: 9}, oneItem(thing))
		if err != nil {
			t.Fatal(err)
		}
		given := func() int64 {
			return queryInt(t, ctx, db, "select coalesce(sum(amount), 0) from player.assets_given_away($1, now() - interval '1 hour')", a)
		}
		if given() != 31 {
			t.Fatalf("given away %d, want the thing and 30", given())
		}
		seedRow(t, ctx, db, "with u as (update player.mails set expires_at = now() - interval '1 minute' where id = $1 returning 1) select count(*) from u", sent.MailID)
		mine := func(found []mail.Delivery) (own []mail.Delivery) {
			for _, delivery := range found {
				if delivery.RecipientID == a {
					own = append(own, delivery)
				}
			}
			return own
		}
		late, err := repo.ReturnExpired(ctx, 1000)
		if err != nil || len(mine(late)) != 1 {
			t.Fatalf("returned %v, %v", late, err)
		}
		if again, err := repo.ReturnExpired(ctx, 1000); err != nil || len(mine(again)) != 0 {
			t.Fatalf("returned again %v, %v", again, err)
		}
		back := listOne(t, ctx, repo, a, mine(late)[0].MailID)
		if back.CodGold != 0 || back.Money != 30 || back.Kept.Item == nil {
			t.Fatalf("back %+v", back)
		}
		if _, err := repo.Claim(ctx, back, placed(back, 0)); err != nil {
			t.Fatal(err)
		}
		if given() != 0 {
			t.Fatalf("after coming home still %d away", given())
		}
	})
}

func scratchDatabase(t *testing.T, ctx context.Context) *Database {
	t.Helper()
	url := os.Getenv("MCGAME_TEST_SCRATCH_DB_URL")
	if url == "" {
		t.Skip("MCGAME_TEST_SCRATCH_DB_URL is not set")
	}
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		t.Fatal("cannot open the scratch database")
	}
	t.Cleanup(pool.Close)
	return &Database{pool: &txPool{pool}}
}

func TestParcel_ManyAtOnceKeepTheTotal(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	db := scratchDatabase(t, ctx)
	a, thing := seedTrader(t, ctx, db, "zz_both_a", 1000)
	b, _ := seedTrader(t, ctx, db, "zz_both_b", 1000)
	repo := NewMailRepository(db)
	var once atomic.Int32
	var wg sync.WaitGroup
	for range 20 {
		wg.Go(func() {
			if _, err := repo.SendParcel(ctx, a, "zz_both_b", "", "", mail.Parcel{ItemID: thing}, oneItem(thing)); err == nil {
				once.Add(1)
			} else if !errors.Is(err, grant.ErrItemChanged) {
				t.Errorf("thing: %v", err)
			}
		})
		wg.Go(func() {
			if _, err := repo.SendParcel(ctx, a, "zz_both_b", "", "", mail.Parcel{Money: 10, CodMoney: 7}, grant.Taken{}); err != nil {
				t.Errorf("a to b: %v", err)
			}
		})
		wg.Go(func() {
			if _, err := repo.SendParcel(ctx, b, "zz_both_a", "", "", mail.Parcel{Money: 10, CodMoney: 3}, grant.Taken{}); err != nil {
				t.Errorf("b to a: %v", err)
			}
		})
	}
	wg.Wait()
	if once.Load() != 1 {
		t.Fatalf("the thing was sent %d times", once.Load())
	}
	for round := range 2 {
		for _, owner := range []int64{a, b} {
			found, err := repo.List(ctx, owner, 0, 200)
			if err != nil {
				t.Fatal(err)
			}
			for i, m := range found {
				for try := range 3 {
					wg.Go(func() {
						if try == 2 && i%4 == 0 {
							_, _, _ = repo.Delete(ctx, []int64{m.ID}, owner)
							return
						}
						_, _ = repo.Claim(ctx, m, placed(m, 100+round*1000+i*10+try))
					})
				}
			}
		}
		wg.Wait()
	}
	moneyA, _ := walletOf(t, ctx, db, a)
	moneyB, _ := walletOf(t, ctx, db, b)
	waiting := queryInt(t, ctx, db, `select coalesce(sum(money), 0) from player.mails where recipient_id in ($1, $2) and deleted_at is null and not attachments_claimed`, a, b)
	lost := queryInt(t, ctx, db, `select coalesce(sum(money), 0) from player.mails where recipient_id in ($1, $2) and deleted_at is not null and not attachments_claimed and sender_id is null`, a, b)
	if moneyA+moneyB+waiting+lost != 2000 {
		t.Fatalf("a %d, b %d, waiting %d, thrown away %d: not 2000", moneyA, moneyB, waiting, lost)
	}
	things := queryInt(t, ctx, db, `select count(*) from player.character_items where character_id in ($1, $2) and template_id = 1`, a, b)
	kept := queryInt(t, ctx, db, `select count(*) from player.mails m join player.mail_attachments a on a.mail_id = m.id where m.recipient_id in ($1, $2) and not m.attachments_claimed and (m.deleted_at is null or m.sender_id is null)`, a, b)
	if things+kept != 2 {
		t.Fatalf("things %d, waiting %d: not 2", things, kept)
	}
}
