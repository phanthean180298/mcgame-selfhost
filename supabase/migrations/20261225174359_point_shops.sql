create table "player"."credit_purchases" (
    "id" bigint generated always as identity primary key,
    "character_id" bigint not null references "player"."characters" ("id") on delete cascade,
    "credit_id" integer not null,
    "quantity" integer not null check ("quantity" > 0),
    "currency_type" integer not null,
    "cost" bigint not null check ("cost" > 0),
    "created_at" timestamp with time zone not null default now()
);
comment on table "player"."credit_purchases" is 'Goods of the point shops (TBL_CREDIT) that a character took. The limits of a day, week, month or for ever are counted from it.';
create index "idx_credit_purchases_character" on "player"."credit_purchases" ("character_id", "credit_id", "created_at");
alter table "player"."credit_purchases" enable row level security;
grant select on table "player"."credit_purchases" to "game_server", "service_role";

create function "player"."credit_period_start"(p_limit_type integer)
returns timestamp with time zone
language sql stable
set search_path to ''
as $$
    select case p_limit_type
        when 1 then date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh'
        when 2 then date_trunc('week', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh'
        when 3 then date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh'
        else '-infinity'::timestamp with time zone
    end;
$$;

create function "player"."credit_used"(p_character_id bigint)
returns table ("credit_id" integer, "limit_type" integer, "used" bigint)
language sql stable
set search_path to ''
as $$
    select "p"."credit_id", "c"."limit_type"::integer, sum("p"."quantity")
    from "player"."credit_purchases" as "p"
    join "data"."data_tbl_credit" as "c" on "c"."id" = "p"."credit_id"
    where "p"."character_id" = p_character_id and "c"."limit_type" between 1 and 4
      and "p"."created_at" >= "player"."credit_period_start"("c"."limit_type"::integer)
    group by 1, 2;
$$;

create function "player"."buy_credit_good"(p_character_id bigint, p_credit_id integer, p_quantity integer, p_currency_type integer, p_items jsonb)
returns table ("status" text, "item_ids" bigint[])
language plpgsql security definer
set search_path to ''
as $$
declare
    v_good "data"."data_tbl_credit";
    v_amount bigint;
    v_cost bigint;
    v_id bigint;
begin
    if p_quantity is null or p_quantity not between 1 and 999 then
        raise exception 'quantity is not valid' using errcode = 'P0001';
    end if;
    select * into v_good from "data"."data_tbl_credit" as "c" where "c"."id" = p_credit_id;
    if v_good."id" is null or v_good."is_sell" = 0 or v_good."c_num1" <= 0 or v_good."c_num2" > 0 then
        return query select 'closed', null::bigint[];
        return;
    end if;
    v_cost := v_good."c_num1"::bigint * p_quantity;
    select "m"."amount" into v_amount from "player"."character_currencies" as "m"
    where "m"."character_id" = p_character_id and "m"."currency_type" = p_currency_type and "m"."season" = 0
    for update;
    if v_amount is null or v_amount < v_cost then
        return query select 'not_enough', null::bigint[];
        return;
    end if;
    if v_good."limit_type" > 0 and p_quantity + (
        select coalesce(sum("p"."quantity"), 0) from "player"."credit_purchases" as "p"
        where "p"."character_id" = p_character_id and "p"."credit_id" = p_credit_id
          and "p"."created_at" >= "player"."credit_period_start"(v_good."limit_type"::integer)
    ) > v_good."limit_num" then
        return query select 'limit', null::bigint[];
        return;
    end if;
    if (select count(*) = 0
            or bool_or("r"."template_id" <> v_good."item_id" or "r"."item_type" <> (case when v_good."type" = 19 then 2 else 1 end)
                or "r"."is_bound" <> (v_good."bind" = 1) or "r"."stack_count" <= 0)
            or sum("r"."stack_count") <> p_quantity
        from jsonb_populate_recordset(null::"player"."character_items", p_items) as "r") is distinct from false then
        raise exception 'items do not match the good' using errcode = 'P0001';
    end if;
    insert into "player"."credit_purchases" ("character_id", "credit_id", "quantity", "currency_type", "cost")
    values (p_character_id, p_credit_id, p_quantity, p_currency_type, v_cost) returning "id" into v_id;
    perform set_config('mcgame.reason', 'credit:' || v_id, true);
    update "player"."character_currencies" as "m" set "amount" = "m"."amount" - v_cost
    where "m"."character_id" = p_character_id and "m"."currency_type" = p_currency_type and "m"."season" = 0;
    return query select 'done', "player"."insert_bag_items"(p_character_id, p_items);
end;
$$;
revoke all on function "player"."buy_credit_good"(bigint, integer, integer, integer, jsonb) from public;
revoke all on function "player"."credit_used"(bigint) from public;
revoke all on function "player"."credit_period_start"(integer) from public;
grant execute on function "player"."buy_credit_good"(bigint, integer, integer, integer, jsonb) to "game_server", "service_role";
grant execute on function "player"."credit_used"(bigint) to "game_server", "service_role";
grant execute on function "player"."credit_period_start"(integer) to "game_server", "service_role";

CREATE OR REPLACE FUNCTION player.character_table_kinds()
 RETURNS TABLE(table_name text, kept boolean, note text)
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
    values
        ('achievement_counts', true, ''),
        ('character_achievements', true, ''),
        ('character_activity_states', true, 'without the mentor row, which two players share'),
        ('character_attributes', true, ''),
        ('character_bounty_boards', true, ''),
        ('character_buffs', true, ''),
        ('character_currencies', true, ''),
        ('character_daily_act', true, ''),
        ('character_daily_counts', true, ''),
        ('character_daily_signins', true, ''),
        ('character_decorations', true, ''),
        ('character_fairies', true, ''),
        ('character_farm_plots', true, ''),
        ('character_feature_states', true, ''),
        ('character_flyers', true, ''),
        ('character_items', true, ''),
        ('character_life_skills', true, ''),
        ('character_loops', true, ''),
        ('character_magic_estate_bag', true, ''),
        ('character_magic_estate_slots', true, ''),
        ('character_magic_estates', true, ''),
        ('character_mounts', true, ''),
        ('character_pet_fight_configs', true, ''),
        ('character_pets', true, ''),
        ('character_progression', true, ''),
        ('character_quest_loops', true, ''),
        ('character_quests', true, ''),
        ('character_resources', true, ''),
        ('character_runes', true, ''),
        ('character_shop_limits', true, ''),
        ('character_skills', true, ''),
        ('character_stat_features', true, ''),
        ('character_titles', true, ''),
        ('character_wallet', true, ''),
        ('item_souls', true, ''),
        ('pet_buffs', true, ''),
        ('pet_skills', true, ''),
        ('pet_stat_features', true, ''),
        ('quest_history', true, ''),
        ('blocks', false, 'relation'),
        ('character_interface_settings', false, 'window settings, no assets'),
        ('character_magic_estate_logs', false, 'log'),
        ('character_magic_estate_replays', false, 'log'),
        ('character_pet_arena_entries', false, 'ranking against others'),
        ('character_snapshots', false, 'the copies'),
        ('chat_logs', false, 'log'),
        ('credit_purchases', false, 'log'),
        ('currency_ledger', false, 'log'),
        ('friends', false, 'relation'),
        ('guild_applications', false, 'guild'),
        ('guild_members', false, 'guild'),
        ('item_ledger', false, 'log'),
        ('pet_arena_rankings', false, 'ranking against others'),
        ('pet_arena_rewards', false, 'paid once a season'),
        ('shop_purchases', false, 'log'),
        ('support_requests', false, 'log'),
        ('trade_items', false, 'two players')
$function$
;
