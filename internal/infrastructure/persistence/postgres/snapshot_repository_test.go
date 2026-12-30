// Database tests for the copies of a character and going back to one.
// They need MCGAME_TEST_DB_URL and always roll back. They copy the character with the most things and pets;
// a database without players, as in CI, gets one of its own for the test.
package postgres

import (
	"context"
	"errors"
	"testing"

	"mcgame-server/internal/infrastructure/adminhttp"
)

func seedOwner(t *testing.T, ctx context.Context, db *Database) {
	t.Helper()
	owner, _ := seedTrader(t, ctx, db, "zz_owner", 1000)
	seedTrader(t, ctx, db, "zz_neighbour", 1000)
	change(t, ctx, db, "insert into player.character_resources (character_id) values ($1) on conflict do nothing", owner)
	change(t, ctx, db, `insert into player.character_items (character_id, template_id, item_type, slot_type, slot_index)
		select $1, 1, 1, 0, slot from generate_series(1, 11) slot`, owner)
	change(t, ctx, db, `insert into player.character_pets (character_id, template_id, name, level)
		select $1, 1, 'zz_pet_' || pet, 10 from generate_series(1, 3) pet`, owner)
}

func richestCharacter(t *testing.T, ctx context.Context, db *Database) int64 {
	t.Helper()
	if queryInt(t, ctx, db, "select count(*) from player.character_items i join player.character_pets p using (character_id)") == 0 {
		seedOwner(t, ctx, db)
	}
	return queryInt(t, ctx, db, `select i.character_id from player.character_items i
		join player.character_pets p on p.character_id = i.character_id
		group by 1 order by count(distinct i.id) * count(distinct p.id) desc limit 1`)
}

func otherCharacter(t *testing.T, ctx context.Context, db *Database, id int64) int64 {
	t.Helper()
	return queryInt(t, ctx, db, "select min(id) from player.characters where id <> $1", id)
}

func takeCopy(t *testing.T, ctx context.Context, db *Database, id int64) int64 {
	t.Helper()
	queryInt(t, ctx, db, "select player.take_character_snapshots(array[$1::bigint], 'before_restore')", id)
	return queryInt(t, ctx, db, "select max(id) from player.character_snapshots where character_id = $1", id)
}

func change(t *testing.T, ctx context.Context, db *Database, sql string, args ...any) {
	t.Helper()
	if _, err := db.pool.Exec(ctx, sql, args...); err != nil {
		t.Fatalf("%s: %v", sql, err)
	}
}

func attempt(t *testing.T, ctx context.Context, db *Database, fn func(ctx context.Context) error) error {
	t.Helper()
	change(t, ctx, db, "savepoint attempt")
	err := fn(ctx)
	if err != nil {
		change(t, ctx, db, "rollback to savepoint attempt")
	}
	return err
}

func TestSnapshot_EveryCharacterTableIsSorted(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		var missing string
		if err := db.pool.QueryRow(ctx, `select coalesce(string_agg(distinct c.relname, ', '), '')
			from pg_class c join pg_attribute a on a.attrelid = c.oid and not a.attisdropped
			where c.relnamespace = 'player'::regnamespace and c.relkind in ('r', 'p') and not c.relispartition
			and (a.attname in ('character_id', 'pet_id') or c.relname = 'item_souls')
			and c.relname not in (select table_name from player.character_table_kinds())`).Scan(&missing); err != nil {
			t.Fatal(err)
		}
		if missing != "" {
			t.Fatalf("decide in player.character_table_kinds whether these belong to a copy: %s", missing)
		}
	})
}

func TestSnapshot_GoingBackGivesTheSameCharacter(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		id := richestCharacter(t, ctx, db)
		first := takeCopy(t, ctx, db, id)
		for _, sql := range []string{
			"delete from player.character_items where id in (select id from player.character_items where character_id = $1 order by id limit 5)",
			"update player.character_items set slot_index = slot_index + 100000 where character_id = $1",
			"insert into player.character_items (character_id, template_id, item_type, slot_type, slot_index) values ($1, 1, 1, 0, 0)",
			"delete from player.character_pets where id = (select min(id) from player.character_pets where character_id = $1)",
			"update player.character_pets set level = 1 where character_id = $1",
			"update player.character_wallet set money = money + 77, gold = 0 where character_id = $1",
			"update player.character_currencies set amount = amount + 5 where character_id = $1",
			"delete from player.character_skills where character_id = $1",
			"update player.character_progression set level = 3 where character_id = $1",
			"delete from player.character_stat_features where character_id = $1",
			"delete from player.character_quests where character_id = $1",
		} {
			change(t, ctx, db, sql, id)
		}

		if err := NewSnapshotRepository(db).Restore(ctx, first, id); err != nil {
			t.Fatal(err)
		}

		second := takeCopy(t, ctx, db, id)
		var differs string
		if err := db.pool.QueryRow(ctx, `with s as (select id, key, value from player.character_snapshots, jsonb_each(data) where id in ($1, $2)),
			plain as (select id, key, (select jsonb_agg(v - 'updated_at' order by (v - 'updated_at')::text)
				from jsonb_array_elements(case jsonb_typeof(value) when 'array' then value else jsonb_build_array(value) end) v) as value from s)
			select coalesce(string_agg(a.key, ', '), '') from plain a join plain b on a.key = b.key and a.id = $1 and b.id = $2
			where a.value is distinct from b.value`, first, second).Scan(&differs); err != nil {
			t.Fatal(err)
		}
		if differs != "" {
			t.Fatalf("not the same after going back: %s", differs)
		}
		if n := queryInt(t, ctx, db, "select count(*) from player.check_currency_ledger() c where c.character_id = $1", id); n != 0 {
			t.Fatalf("%d balances no longer match the ledger", n)
		}
	})
}

func TestSnapshot_ThingsGivenAwayDoNotComeBack(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		id := richestCharacter(t, ctx, db)
		other := otherCharacter(t, ctx, db, id)
		change(t, ctx, db, "update player.character_wallet set money = 1000 where character_id = $1", id)
		item := queryInt(t, ctx, db, `insert into player.character_items (character_id, template_id, item_type, slot_type, slot_index, stack_count)
			values ($1, 999999, 1, 0, 90000, 10) returning id`, id)
		copyID := takeCopy(t, ctx, db, id)
		change(t, ctx, db, "select set_config('mcgame.reason', 'trade', true)")
		change(t, ctx, db, "update player.character_items set stack_count = 6 where id = $1", item)
		half := queryInt(t, ctx, db, `insert into player.character_items (character_id, template_id, item_type, slot_type, slot_index, stack_count)
			values ($1, 999999, 1, 0, 90001, 4) returning id`, id)
		change(t, ctx, db, "update player.character_items set character_id = $2, slot_index = 90000 where id = $1", half, other)
		change(t, ctx, db, "update player.character_wallet set money = money - 300 where character_id = $1", id)
		change(t, ctx, db, "select set_config('mcgame.reason', 'shop_sale', true)")
		change(t, ctx, db, "delete from player.character_items where id = $1", item)

		if err := attempt(t, ctx, db, func(ctx context.Context) error {
			_, err := NewSnapshotRepository(db).RestoreItem(ctx, copyID, id, item)
			return err
		}); !errors.Is(err, adminhttp.ErrRestoreRefused) {
			t.Fatalf("one item: %v", err)
		}
		if err := NewSnapshotRepository(db).Restore(ctx, copyID, id); err != nil {
			t.Fatal(err)
		}

		if n := queryInt(t, ctx, db, "select sum(stack_count) from player.character_items where template_id = 999999"); n != 10 {
			t.Fatalf("%d pieces exist, want the 10 of before", n)
		}
		if money := queryInt(t, ctx, db, "select money from player.character_wallet where character_id = $1", id); money != 700 {
			t.Fatalf("money %d, want 700", money)
		}
	})
}

func TestSnapshot_OneItemComesBackOnce(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		id := richestCharacter(t, ctx, db)
		change(t, ctx, db, "update player.character_resources set bag_slots = 1 where character_id = $1", id)
		change(t, ctx, db, "delete from player.character_items where character_id = $1 and slot_type = 0 and slot_index = 29", id)
		item := queryInt(t, ctx, db, `insert into player.character_items (character_id, template_id, item_type, slot_type, slot_index)
			values ($1, 999999, 1, 0, 90000) returning id`, id)
		change(t, ctx, db, "insert into player.item_souls (item_id, slot_index, soul_id) values ($1, 0, 7)", item)
		copyID := takeCopy(t, ctx, db, id)
		change(t, ctx, db, "delete from player.character_items where id = $1", item)
		deletion := queryInt(t, ctx, db, "select max(id) from player.item_ledger where item_id = $1 and action = 'delete'", item)
		repo := NewSnapshotRepository(db)

		if _, err := repo.RestoreItem(ctx, copyID, id, item); err != nil {
			t.Fatal(err)
		}
		if n := queryInt(t, ctx, db, "select count(*) from player.item_souls where item_id = $1", item); n != 1 {
			t.Fatal("the soul in the item is missing")
		}
		if n := queryInt(t, ctx, db, "select slot_index from player.character_items where id = $1", item); n < 0 || n > 29 {
			t.Fatalf("one page has 30 places, the item came back in place %d", n)
		}
		change(t, ctx, db, "update player.character_items set stack_count = 1 where id = $1", item)

		if err := attempt(t, ctx, db, func(ctx context.Context) error {
			_, err := repo.RestoreItem(ctx, copyID, id, item)
			return err
		}); !errors.Is(err, adminhttp.ErrRestoreRefused) {
			t.Fatalf("second time: %v", err)
		}
		if err := attempt(t, ctx, db, func(ctx context.Context) error {
			_, err := db.pool.Exec(ctx, "select player.restore_deleted_item($1, $2)", deletion, id)
			return err
		}); err == nil {
			t.Fatal("the deletion record gave the item a second time")
		}
	})
}

func TestSnapshot_RefusedRestoreChangesNothing(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		id := richestCharacter(t, ctx, db)
		other := otherCharacter(t, ctx, db, id)
		copyID := takeCopy(t, ctx, db, id)
		change(t, ctx, db, "update player.character_pets set character_id = $2 where id = (select min(id) from player.character_pets where character_id = $1)", id, other)
		change(t, ctx, db, "update player.character_wallet set money = 123 where character_id = $1", id)
		repo := NewSnapshotRepository(db)

		for name, owner := range map[string]int64{"pet moved": id, "copy of another player": other} {
			if err := attempt(t, ctx, db, func(ctx context.Context) error { return repo.Restore(ctx, copyID, owner) }); !errors.Is(err, adminhttp.ErrRestoreRefused) {
				t.Fatalf("%s: %v", name, err)
			}
		}
		if money := queryInt(t, ctx, db, "select money from player.character_wallet where character_id = $1", id); money != 123 {
			t.Fatalf("money %d changed by a refused restore", money)
		}
	})
}

func TestSnapshot_TakesOnlyWhatChangedAndCleansUp(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		id := richestCharacter(t, ctx, db)
		change(t, ctx, db, "delete from player.character_snapshots")
		repo := NewSnapshotRepository(db)
		take := func() int {
			n, err := repo.Take(ctx, []int64{id, -1})
			if err != nil {
				t.Fatal(err)
			}
			return n
		}
		if a, b := take(), take(); a != 1 || b != 0 {
			t.Fatalf("copies %d then %d, want 1 then 0", a, b)
		}
		change(t, ctx, db, "update player.character_wallet set money = money + 1 where character_id = $1", id)
		if n := take(); n != 1 {
			t.Fatalf("changed character: %d copies, want 1", n)
		}
		if err := repo.TakeAtSignIn(ctx, id); err != nil {
			t.Fatal(err)
		}
		if n := queryInt(t, ctx, db, "select count(*) from player.character_snapshots"); n != 2 {
			t.Fatalf("%d copies, a sign-in soon after one must add none", n)
		}

		day := "date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh'"
		change(t, ctx, db, "update player.character_snapshots set taken_at = "+day+" - interval '1 day' where id = (select min(id) from player.character_snapshots)")
		if n, err := repo.Purge(ctx, 2); err != nil || n != 0 {
			t.Fatalf("yesterday must stay: %d, %v", n, err)
		}
		change(t, ctx, db, "update player.character_snapshots set taken_at = "+day+" - interval '1 day 1 second' where id = (select min(id) from player.character_snapshots)")
		if n, err := repo.Purge(ctx, 2); err != nil || n != 1 {
			t.Fatalf("the day before yesterday must go: %d, %v", n, err)
		}
	})
}

func TestSnapshot_FullBagRefusesAnItem(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		id := richestCharacter(t, ctx, db)
		change(t, ctx, db, "delete from player.character_items where character_id = $1 and slot_type = 0", id)
		change(t, ctx, db, "update player.character_resources set bag_slots = 2 where character_id = $1", id)
		item := queryInt(t, ctx, db, `insert into player.character_items (character_id, template_id, item_type, slot_type, slot_index)
			values ($1, 999999, 1, 0, 0) returning id`, id)
		copyID := takeCopy(t, ctx, db, id)
		change(t, ctx, db, "delete from player.character_items where id = $1", item)
		deletion := queryInt(t, ctx, db, "select max(id) from player.item_ledger where item_id = $1 and action = 'delete'", item)
		change(t, ctx, db, `insert into player.character_items (character_id, template_id, item_type, slot_type, slot_index)
			select $1, 999999, 1, 0, s from generate_series(0, 59) s`, id)
		restores := map[string]func(ctx context.Context) error{
			"copy": func(ctx context.Context) error {
				_, err := NewSnapshotRepository(db).RestoreItem(ctx, copyID, id, item)
				return err
			},
			"deletion record": func(ctx context.Context) error {
				_, err := db.pool.Exec(ctx, "select player.restore_deleted_item($1, $2)", deletion, id)
				return err
			},
		}
		for name, restore := range restores {
			if err := attempt(t, ctx, db, restore); err == nil {
				t.Errorf("%s: a full bag took the item", name)
			}
		}
		change(t, ctx, db, "delete from player.character_items where character_id = $1 and slot_type = 0 and slot_index = 59", id)
		if err := restores["deletion record"](ctx); err != nil {
			t.Fatalf("the last place of the second page is free: %v", err)
		}
	})
}
