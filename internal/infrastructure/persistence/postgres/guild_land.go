// The land of a guild: buildings, research, the store, gifts and income. Each step is one database function that
// locks the guild first and changes everything or nothing.
package postgres

import (
	"context"
	"errors"
	"fmt"

	appguild "mcgame-server/internal/application/guild"
	"mcgame-server/internal/domain/grant"
	"mcgame-server/internal/domain/guild"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

var guildRefusals = map[string]error{
	"not enough currency": grant.ErrTooPoor,
	"item changed":        grant.ErrItemChanged,
	"guild store full":    appguild.ErrStoreFull,
	"not a member":        appguild.ErrNotInGuild,
}

func (r *GuildRepository) ListBuildings(ctx context.Context, guildID int64) ([]guild.Building, error) {
	rows, err := r.db.pool.Query(ctx, "select * from player.list_guild_buildings($1)", guildID)
	if err != nil {
		return nil, fmt.Errorf("list guild buildings: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[guild.Building])
}

func (r *GuildRepository) StartBuilding(ctx context.Context, guildID, actorID int64, place, tid int, isNew bool) (guild.Step, int64, error) {
	var step guild.Step
	var id int64
	err := r.db.pool.QueryRow(ctx, "select * from player.start_guild_building($1, $2, $3, $4, $5)", guildID, actorID, place, tid, isNew).Scan(&step, &id)
	if err != nil {
		return "", 0, fmt.Errorf("start guild building: %w", err)
	}
	return step, id, nil
}

func (r *GuildRepository) CancelBuilding(ctx context.Context, guildID, actorID, buildingID int64) (guild.Step, int, error) {
	var step guild.Step
	var place int
	err := r.db.pool.QueryRow(ctx, "select * from player.cancel_guild_building($1, $2, $3)", guildID, actorID, buildingID).Scan(&step, &place)
	if err != nil {
		return "", 0, fmt.Errorf("cancel guild building: %w", err)
	}
	return step, place, nil
}

func (r *GuildRepository) FinishBuilding(ctx context.Context, guildID, actorID, buildingID int64) (guild.Finished, error) {
	var done guild.Finished
	err := r.db.pool.QueryRow(ctx, "select * from player.finish_guild_building($1, $2, $3)", guildID, actorID, buildingID).
		Scan(&done.Step, &done.Place, &done.WasTID, &done.TID)
	if err != nil {
		return guild.Finished{}, fmt.Errorf("finish guild building: %w", err)
	}
	return done, nil
}

func (r *GuildRepository) DevelopSkill(ctx context.Context, guildID, actorID int64, skillID int) (guild.Step, error) {
	var step guild.Step
	if err := r.db.pool.QueryRow(ctx, "select player.develop_guild_skill($1, $2, $3)", guildID, actorID, skillID).Scan(&step); err != nil {
		return "", fmt.Errorf("develop guild skill: %w", err)
	}
	return step, nil
}

func (r *GuildRepository) AddIncome(ctx context.Context, guildID, characterID int64, income guild.Income) (bool, error) {
	var added bool
	err := r.db.pool.QueryRow(ctx, "select player.add_guild_income($1, $2, $3, $4, $5, $6)",
		guildID, characterID, income.Experience, income.Funds, income.Contribution, income.Reason).Scan(&added)
	if err != nil {
		return false, fmt.Errorf("add guild income: %w", err)
	}
	return added, nil
}

func (r *GuildRepository) TakeFunds(ctx context.Context, guildID, amount int64, reason string) (int64, error) {
	var taken *int64
	if err := r.db.pool.QueryRow(ctx, "select player.take_guild_funds($1, $2, $3)", guildID, amount, reason).Scan(&taken); err != nil {
		return 0, fmt.Errorf("take guild funds: %w", err)
	}
	if taken == nil {
		return 0, appguild.ErrGuildNotFound
	}
	return *taken, nil
}

func (r *GuildRepository) DonateMoney(ctx context.Context, guildID, characterID int64, gift guild.MoneyGift) error {
	_, err := r.db.pool.Exec(ctx, "select player.donate_guild_money($1, $2, $3, $4, $5, $6)",
		guildID, characterID, gift.Money, gift.Gold, gift.Funds, gift.Points)
	return guildLandError("donate money to the guild", err)
}

func (r *GuildRepository) DonateMaterial(ctx context.Context, guildID, characterID int64, gift guild.MaterialGift) ([]*guild.GuildWarehouseSlot, error) {
	rows, err := r.db.pool.Query(ctx, "select id, guild_id, slot_index, template_id, stack_count from player.donate_guild_material($1, $2, $3, $4, $5, $6, $7)",
		guildID, characterID, gift.ItemID, gift.ItemCount, gift.TemplateID, gift.Count, gift.Points)
	if err != nil {
		return nil, guildLandError("donate material to the guild", err)
	}
	slots, err := pgx.CollectRows(rows, pgx.RowToAddrOfStructByPos[guild.GuildWarehouseSlot])
	return slots, guildLandError("donate material to the guild", err)
}

func (r *GuildRepository) MoveMaterial(ctx context.Context, guildID int64, from, to int) (guild.StoreMove, error) {
	var move guild.StoreMove
	err := r.db.pool.QueryRow(ctx, "select * from player.move_guild_material($1, $2, $3)", guildID, from, to).
		Scan(&move.Step, &move.FromID, &move.ToID, &move.FromCount, &move.ToCount)
	if err != nil {
		return guild.StoreMove{}, fmt.Errorf("move guild material: %w", err)
	}
	return move, nil
}

func (r *GuildRepository) DropMaterial(ctx context.Context, guildID, actorID, slotID int64) (guild.StoreDrop, error) {
	var drop guild.StoreDrop
	err := r.db.pool.QueryRow(ctx, "select * from player.drop_guild_material($1, $2, $3)", guildID, actorID, slotID).
		Scan(&drop.Step, &drop.SlotIndex, &drop.TemplateID, &drop.StackCount)
	if err != nil {
		return guild.StoreDrop{}, fmt.Errorf("drop guild material: %w", err)
	}
	return drop, nil
}

func (r *GuildRepository) StorePages(ctx context.Context, guildID int64) (int, error) {
	var pages int
	if err := r.db.pool.QueryRow(ctx, "select player.guild_store_pages($1)", guildID).Scan(&pages); err != nil {
		return 0, fmt.Errorf("count guild store pages: %w", err)
	}
	return pages, nil
}

func guildLandError(step string, err error) error {
	if err == nil {
		return nil
	}
	var refused *pgconn.PgError
	if errors.As(err, &refused) && refused.Code == raisedException {
		if known, ok := guildRefusals[refused.Message]; ok {
			return known
		}
	}
	return fmt.Errorf("%s: %w", step, err)
}
