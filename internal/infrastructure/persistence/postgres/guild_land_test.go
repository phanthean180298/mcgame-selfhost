// Database tests for the land of a guild. The race tests commit, so they run only on the scratch copy.
package postgres

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	appguild "mcgame-server/internal/application/guild"
	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/guild"
)

const (
	hallPlace, hallOne, hallTwo   = 10, 2, 6
	storeOne, houseOne            = 5, 3
	academyOne, firstSkill        = 4, 5187
	secondSkill, starterGuildSize = 5188, 20
)

func seedGuild(t *testing.T, ctx context.Context, db *Database, name string, leader int64) int64 {
	t.Helper()
	id := queryInt(t, ctx, db, "insert into player.guilds (name, leader_id, level, max_population) values ($1, $2, 1, 20) returning id", name, leader)
	joinGuild(t, ctx, db, id, leader, guild.RankLeader)
	return id
}

func joinGuild(t *testing.T, ctx context.Context, db *Database, guildID, characterID int64, rank int) {
	t.Helper()
	queryInt(t, ctx, db, "insert into player.guild_members (guild_id, character_id, rank) values ($1, $2, $3) returning id", guildID, characterID, rank)
}

func giveGuild(t *testing.T, ctx context.Context, db *Database, guildID, funds, exp int64) {
	t.Helper()
	queryInt(t, ctx, db, "update player.guilds set funds = $2, experience = $3 where id = $1 returning id", guildID, funds, exp)
}

func putBuilding(t *testing.T, ctx context.Context, db *Database, guildID int64, place, tid int) {
	t.Helper()
	queryInt(t, ctx, db, "insert into player.guild_buildings (guild_id, place, tid) values ($1, $2, $3) returning id", guildID, place, tid)
}

func putMaterial(t *testing.T, ctx context.Context, db *Database, guildID int64, template, count int) {
	t.Helper()
	if _, err := db.pool.Exec(ctx, "select player.add_guild_material($1, $2, $3)", guildID, template, count); err != nil {
		t.Fatal(err)
	}
}

func materialLeft(t *testing.T, ctx context.Context, db *Database, guildID int64, template int) int64 {
	t.Helper()
	return queryInt(t, ctx, db, "select coalesce(sum(stack_count), 0) from player.guild_warehouse where guild_id = $1 and template_id = $2", guildID, template)
}

func TestGuildLand_BuildingRules(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		leader, _ := seedTrader(t, ctx, db, "zz_land_a", 0)
		member, _ := seedTrader(t, ctx, db, "zz_land_b", 0)
		repo := NewGuildRepository(db)
		id := seedGuild(t, ctx, db, "zz_land", leader)
		joinGuild(t, ctx, db, id, member, guild.RankViceLeader)
		start := func(actor int64, place, tid int, isNew bool) (guild.Step, int64) {
			step, building, err := repo.StartBuilding(ctx, id, actor, place, tid, isNew)
			if err != nil {
				t.Fatal(err)
			}
			return step, building
		}
		expect := func(name string, got, want guild.Step) {
			t.Helper()
			if got != want {
				t.Fatalf("%s: %s, want %s", name, got, want)
			}
		}
		step, _ := start(member, hallPlace, hallOne, true)
		expect("only the leader builds", step, guild.StepNotLeader)
		step, _ = start(leader, 1, hallOne, true)
		expect("the hall has its own place", step, guild.StepPlace)
		step, _ = start(leader, hallPlace, houseOne, true)
		expect("nothing else stands there", step, guild.StepPlace)
		step, _ = start(leader, 1, storeOne, true)
		expect("the store needs a hall", step, guild.StepNeeds)
		step, _ = start(leader, 99, storeOne, true)
		expect("no such place", step, guild.StepUnknown)
		step, _ = start(leader, 1, 10, true)
		expect("a site is no building", step, guild.StepUnknown)
		step, hall := start(leader, hallPlace, hallOne, true)
		expect("hall", step, guild.StepStarted)
		step, _ = start(leader, hallPlace, hallOne, true)
		expect("twice at one place", step, guild.StepTaken)
		step, _ = start(leader, hallPlace, hallTwo, false)
		expect("a site cannot be raised", step, guild.StepUnknown)

		done, err := repo.FinishBuilding(ctx, id, leader, hall)
		if err != nil || done.Step != guild.StepFinished || done.TID != hallOne || done.WasTID != guild.BuildingSite {
			t.Fatalf("hall finished: %+v %v", done, err)
		}
		done, err = repo.FinishBuilding(ctx, id, leader, hall)
		if err != nil || done.Step != guild.StepUnknown {
			t.Fatalf("finished twice: %+v %v", done, err)
		}
		step, house := start(leader, 1, houseOne, true)
		expect("first house", step, guild.StepStarted)
		step, second := start(leader, 2, houseOne, true)
		expect("second house", step, guild.StepStarted)
		step, _ = start(leader, 3, houseOne, true)
		expect("third house", step, guild.StepLimit)
		cancelled, place, err := repo.CancelBuilding(ctx, id, leader, second)
		if err != nil || cancelled != guild.StepCancelled || place != 2 {
			t.Fatalf("cancel: %s %d %v", cancelled, place, err)
		}
		done, err = repo.FinishBuilding(ctx, id, leader, house)
		if err != nil || done.Step != guild.StepMissing {
			t.Fatalf("house without money: %+v %v", done, err)
		}
		buildings, err := repo.ListBuildings(ctx, id)
		if err != nil || len(buildings) != 2 || buildings[0].Target() != houseOne || !buildings[0].IsSite() || buildings[1].TID != hallOne {
			t.Fatalf("buildings %+v %v", buildings, err)
		}
	})
}

func TestGuildLand_FinishTakesTheCostAndRaisesTheGuild(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		leader, _ := seedTrader(t, ctx, db, "zz_cost_a", 0)
		repo := NewGuildRepository(db)
		id := seedGuild(t, ctx, db, "zz_cost", leader)
		putBuilding(t, ctx, db, id, hallPlace, hallOne)
		putBuilding(t, ctx, db, id, 1, storeOne)
		putBuilding(t, ctx, db, id, 2, houseOne)
		giveGuild(t, ctx, db, id, 1260001, 2016002)
		putMaterial(t, ctx, db, id, guild.MaterialGeneral, 3003)
		putMaterial(t, ctx, db, id, guild.MaterialRare, 1600)
		putMaterial(t, ctx, db, id, guild.MaterialSpecial, 2005)
		step, hall, err := repo.StartBuilding(ctx, id, leader, hallPlace, hallTwo, false)
		if err != nil || step != guild.StepStarted {
			t.Fatalf("start: %s %v", step, err)
		}
		done, err := repo.FinishBuilding(ctx, id, leader, hall)
		if err != nil || done.Step != guild.StepFinished || done.WasTID != hallOne || done.TID != hallTwo {
			t.Fatalf("finish: %+v %v", done, err)
		}
		found, err := repo.GetByID(ctx, id)
		if err != nil || found.Level != 2 || found.Funds != 1 || found.Experience != 2 || found.MaxPopulation != 40 {
			t.Fatalf("guild %+v %v", found, err)
		}
		for template, want := range map[int]int64{guild.MaterialGeneral: 3, guild.MaterialRare: 0, guild.MaterialSpecial: 5} {
			if got := materialLeft(t, ctx, db, id, template); got != want {
				t.Errorf("material %d: %d left, want %d", template, got, want)
			}
		}
		if pages, err := repo.StorePages(ctx, id); err != nil || pages != 1 {
			t.Fatalf("pages %d %v", pages, err)
		}
		found.Name, found.Funds, found.Level = "zz_cost2", 99, 9
		if err := repo.Update(ctx, found); err != nil {
			t.Fatal(err)
		}
		if again, err := repo.GetByID(ctx, id); err != nil || again.Name != "zz_cost2" || again.Funds != 1 || again.Level != 2 {
			t.Fatalf("settings changed the money: %+v %v", again, err)
		}
	})
}

func TestGuildLand_Research(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		leader, _ := seedTrader(t, ctx, db, "zz_skill_a", 0)
		repo := NewGuildRepository(db)
		id := seedGuild(t, ctx, db, "zz_skill", leader)
		develop := func(name string, skill int, want guild.Step) {
			t.Helper()
			if step, err := repo.DevelopSkill(ctx, id, leader, skill); err != nil || step != want {
				t.Fatalf("%s: %s %v, want %s", name, step, err, want)
			}
		}
		develop("no academy", firstSkill, guild.StepNeeds)
		putBuilding(t, ctx, db, id, 11, academyOne)
		develop("no money", firstSkill, guild.StepMissing)
		giveGuild(t, ctx, db, id, 240001, 259276)
		develop("second before first", secondSkill, guild.StepOrder)
		develop("not a guild skill", 1, guild.StepUnknown)
		develop("first", firstSkill, guild.StepDone)
		develop("again", firstSkill, guild.StepTaken)
		develop("guild too low", secondSkill, guild.StepLevel)
		found, err := repo.GetByID(ctx, id)
		if err != nil || found.Funds != 1 || found.Experience != 2 {
			t.Fatalf("guild %+v %v", found, err)
		}
	})
}

func TestGuildLand_Donations(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		giver, thing := seedTrader(t, ctx, db, "zz_gift_a", 5000)
		stranger, _ := seedTrader(t, ctx, db, "zz_gift_b", 5000)
		repo := NewGuildRepository(db)
		id := seedGuild(t, ctx, db, "zz_gift", giver)
		points := func() int64 {
			return queryInt(t, ctx, db, "select coalesce(sum(amount), 0) from player.character_currencies where character_id = $1 and currency_type = 21", giver)
		}
		try := func(run func(ctx context.Context) error) error { return inNestedTx(t, ctx, db, run) }
		money := func(who int64, gift guild.MoneyGift) error {
			return try(func(ctx context.Context) error { return repo.DonateMoney(ctx, id, who, gift) })
		}
		if err := money(giver, guild.MoneyGift{Money: 5001, Funds: 5001, Points: 625}); !errors.Is(err, grant.ErrTooPoor) {
			t.Fatalf("too poor: %v", err)
		}
		if err := money(stranger, guild.MoneyGift{Money: 1000, Funds: 1000, Points: 125}); !errors.Is(err, appguild.ErrNotInGuild) {
			t.Fatalf("stranger: %v", err)
		}
		if err := money(giver, guild.MoneyGift{Money: -5, Gold: 6, Funds: 1}); err == nil {
			t.Fatal("a negative gift was taken")
		}
		if err := money(giver, guild.MoneyGift{Money: 1000, Funds: 1000, Points: 125}); err != nil {
			t.Fatal(err)
		}
		if silver, _ := walletOf(t, ctx, db, giver); silver != 4000 || points() != 125 {
			t.Fatalf("silver %d, points %d", silver, points())
		}
		queryInt(t, ctx, db, "update player.character_items set stack_count = 10 where id = $1 returning id", thing)
		give := func(count, stored int) error {
			return try(func(ctx context.Context) error {
				_, err := repo.DonateMaterial(ctx, id, giver, guild.MaterialGift{ItemID: thing, ItemCount: count, TemplateID: guild.MaterialRare, Count: stored, Points: 7})
				return err
			})
		}
		if err := give(4, 100); !errors.Is(err, appguild.ErrStoreFull) {
			t.Fatalf("no store: %v", err)
		}
		putBuilding(t, ctx, db, id, 1, storeOne)
		if err := give(11, 100); !errors.Is(err, grant.ErrItemChanged) {
			t.Fatalf("more than there is: %v", err)
		}
		if err := give(4, 100000); err != nil {
			t.Fatal(err)
		}
		if err := give(6, 50); err != nil {
			t.Fatal(err)
		}
		if err := give(1, 50); !errors.Is(err, grant.ErrItemChanged) {
			t.Fatalf("nothing left: %v", err)
		}
		if got := materialLeft(t, ctx, db, id, guild.MaterialRare); got != 100050 || points() != 139 {
			t.Fatalf("material %d, points %d", got, points())
		}
		if err := give(1, 99999*30); !errors.Is(err, grant.ErrItemChanged) {
			t.Fatalf("gone thing: %v", err)
		}
		if funds, err := repo.TakeFunds(ctx, id, 5000, "test"); err != nil || funds != 1000 {
			t.Fatalf("funds taken %d %v", funds, err)
		}
	})
}

func TestGuildLand_StoreMoves(t *testing.T) {
	inRolledBackTx(t, func(ctx context.Context, db *Database) {
		leader, _ := seedTrader(t, ctx, db, "zz_move_a", 0)
		repo := NewGuildRepository(db)
		id := seedGuild(t, ctx, db, "zz_move", leader)
		putBuilding(t, ctx, db, id, 1, storeOne)
		putMaterial(t, ctx, db, id, guild.MaterialGeneral, 100099)
		putMaterial(t, ctx, db, id, guild.MaterialRare, 5)
		move := func(from, to int, want guild.Step) guild.StoreMove {
			t.Helper()
			got, err := repo.MoveMaterial(ctx, id, from, to)
			if err != nil || got.Step != want {
				t.Fatalf("%d to %d: %+v %v, want %s", from, to, got, err, want)
			}
			return got
		}
		move(0, 30, guild.StepUnknown)
		move(7, 8, guild.StepUnknown)
		move(1, 2, guild.StepOther)
		move(1, 9, guild.StepMoved)
		if got := move(9, 0, guild.StepFilled); got.FromCount != 100 || got.ToCount != 99999 {
			t.Fatalf("full stack %+v", got)
		}
		if got := move(0, 9, guild.StepFilled); got.FromCount != 100 || got.ToCount != 99999 {
			t.Fatalf("other way %+v", got)
		}
		dropped, err := repo.DropMaterial(ctx, id, leader, move(0, 3, guild.StepMoved).FromID)
		if err != nil || dropped.Step != guild.StepDropped || dropped.StackCount != 100 || dropped.SlotIndex != 3 {
			t.Fatalf("dropped %+v %v", dropped, err)
		}
		if refused, err := repo.DropMaterial(ctx, id, leader+1, 1); err != nil || refused.Step != guild.StepNotLeader {
			t.Fatalf("dropped by another: %+v %v", refused, err)
		}
	})
}

func TestGuildLand_ManyAtOnce(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()
	db := scratchDatabase(t, ctx)
	a, _ := seedTrader(t, ctx, db, "zz_many_a", 100000)
	b, _ := seedTrader(t, ctx, db, "zz_many_b", 100000)
	repo := NewGuildRepository(db)
	id := seedGuild(t, ctx, db, "zz_many", a)
	joinGuild(t, ctx, db, id, b, guild.RankMember)
	putBuilding(t, ctx, db, id, 1, storeOne)
	putBuilding(t, ctx, db, id, 11, academyOne)
	var started, finished, opened atomic.Int32
	var wg sync.WaitGroup
	for range 50 {
		wg.Go(func() {
			if step, _, err := repo.StartBuilding(ctx, id, a, hallPlace, hallOne, true); err != nil {
				t.Errorf("start: %v", err)
			} else if step == guild.StepStarted {
				started.Add(1)
			}
		})
	}
	wg.Wait()
	site := queryInt(t, ctx, db, "select id from player.guild_buildings where guild_id = $1 and place = $2", id, hallPlace)
	giveGuild(t, ctx, db, id, 240000, 259274)
	for i := range 50 {
		wg.Go(func() {
			if done, err := repo.FinishBuilding(ctx, id, a, site); err != nil {
				t.Errorf("finish: %v", err)
			} else if done.Step == guild.StepFinished {
				finished.Add(1)
			}
		})
		wg.Go(func() {
			if step, err := repo.DevelopSkill(ctx, id, a, firstSkill); err != nil {
				t.Errorf("skill: %v", err)
			} else if step == guild.StepDone {
				opened.Add(1)
			}
		})
		wg.Go(func() {
			giver := a
			if i%2 == 0 {
				giver = b
			}
			if err := repo.DonateMoney(ctx, id, giver, guild.MoneyGift{Money: 1000, Funds: 1000, Points: 125}); err != nil {
				t.Errorf("money: %v", err)
			}
		})
		wg.Go(func() {
			if _, err := repo.AddIncome(ctx, id, b, guild.Income{Experience: 3, Funds: 2, Contribution: 1, Reason: "test"}); err != nil {
				t.Errorf("income: %v", err)
			}
		})
	}
	wg.Wait()
	if started.Load() != 1 || finished.Load() != 1 || opened.Load() != 1 {
		t.Fatalf("started %d, finished %d, opened %d", started.Load(), finished.Load(), opened.Load())
	}
	found, err := repo.GetByID(ctx, id)
	if err != nil || found.Funds != 50100 || found.Experience != 150 || found.MaxPopulation != starterGuildSize {
		t.Fatalf("guild %+v %v", found, err)
	}
	silverA, _ := walletOf(t, ctx, db, a)
	silverB, _ := walletOf(t, ctx, db, b)
	if silverA+silverB != 150000 {
		t.Fatalf("silver %d and %d", silverA, silverB)
	}
	given := queryInt(t, ctx, db, "select sum(contribution_donate) from player.guild_members where guild_id = $1", id)
	if points := queryInt(t, ctx, db, "select sum(amount) from player.character_currencies where currency_type = 21 and character_id in ($1, $2)", a, b); points != 6250 || given != 6250 {
		t.Fatalf("points %d, in the list %d", points, given)
	}
}
