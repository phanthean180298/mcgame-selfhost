create table "player"."merchant_finds" (
    "id" bigint generated always as identity primary key,
    "reference" text not null unique check (length("reference") between 1 and 80),
    "character_id" bigint not null references "player"."characters" ("id") on delete cascade,
    "npc_id" integer not null,
    "choice" text not null check ("choice" in ('greet', 'rob', 'pet', 'book')),
    "gold" bigint not null check ("gold" >= 0),
    "created_at" timestamp with time zone not null default now()
);
comment on table "player"."merchant_finds" is 'Who dealt with a secret merchant. One appearance of a merchant has one reference, so it can pay out only once.';
create index "idx_merchant_finds_character" on "player"."merchant_finds" ("character_id", "created_at");
alter table "player"."merchant_finds" enable row level security;
grant select on table "player"."merchant_finds" to "game_server", "service_role";

create function "player"."find_merchant"(p_character_id bigint, p_reference text, p_npc_id integer, p_choice text, p_gold bigint, p_items jsonb)
returns table ("status" text, "item_ids" bigint[])
language plpgsql security definer
set search_path to ''
as $$
declare
    v_id bigint;
    v_gold bigint;
begin
    if p_gold is null or p_gold < 0 then
        raise exception 'price is not valid' using errcode = 'P0001';
    end if;
    if exists (select 1 from "player"."merchant_finds" as "f" where "f"."reference" = p_reference) then
        return query select 'repeated', null::bigint[];
        return;
    end if;
    select "w"."gold" into v_gold from "player"."character_wallet" as "w" where "w"."character_id" = p_character_id for update;
    if v_gold is null or v_gold < p_gold then
        return query select 'not_enough', null::bigint[];
        return;
    end if;
    insert into "player"."merchant_finds" ("reference", "character_id", "npc_id", "choice", "gold")
    values (p_reference, p_character_id, p_npc_id, p_choice, p_gold)
    on conflict ("reference") do nothing returning "id" into v_id;
    if v_id is null then
        return query select 'repeated', null::bigint[];
        return;
    end if;
    perform set_config('mcgame.reason', 'merchant:' || v_id, true);
    if p_gold > 0 then
        update "player"."character_wallet" as "w" set "gold" = "w"."gold" - p_gold
        where "w"."character_id" = p_character_id;
    end if;
    return query select 'done', "player"."insert_bag_items"(p_character_id, p_items);
end;
$$;

create function "player"."hand_in_for_silver"(p_character_id bigint, p_quest_id integer, p_item_id bigint, p_template_id integer, p_money bigint, p_day date, p_kind text, p_most integer)
returns text
language plpgsql security definer
set search_path to ''
as $$
declare
    v_left integer;
    v_done integer;
begin
    if p_money is null or p_money <= 0 or p_most is null or p_most <= 0 then
        raise exception 'reward is not valid' using errcode = 'P0001';
    end if;
    perform 1 from "player"."character_wallet" as "w" where "w"."character_id" = p_character_id for update;
    if not found then
        raise exception 'wallet not found' using errcode = 'P0001';
    end if;
    select "i"."stack_count" - 1 into v_left from "player"."character_items" as "i"
    where "i"."id" = p_item_id and "i"."character_id" = p_character_id and "i"."template_id" = p_template_id
      and "i"."item_type" = 1 and "i"."slot_type" = 0 and "i"."stack_count" > 0
    for update;
    if v_left is null then
        return 'no_item';
    end if;
    insert into "player"."character_daily_counts" as "c" ("character_id", "day", "kind", "done")
    values (p_character_id, p_day, p_kind, 1)
    on conflict ("character_id", "day", "kind") do update set "done" = "c"."done" + 1 where "c"."done" < p_most
    returning "c"."done" into v_done;
    if v_done is null then
        return 'limit';
    end if;
    perform set_config('mcgame.reason', 'quest:' || p_quest_id || ':' || p_day || ':' || v_done, true);
    if v_left = 0 then
        delete from "player"."character_items" as "i" where "i"."id" = p_item_id;
    else
        update "player"."character_items" as "i" set "stack_count" = v_left where "i"."id" = p_item_id;
    end if;
    update "player"."character_wallet" as "w" set "money" = "w"."money" + p_money where "w"."character_id" = p_character_id;
    return 'done';
end;
$$;

revoke all on function "player"."find_merchant"(bigint, text, integer, text, bigint, jsonb) from public;
revoke all on function "player"."hand_in_for_silver"(bigint, integer, bigint, integer, bigint, date, text, integer) from public;
grant execute on function "player"."find_merchant"(bigint, text, integer, text, bigint, jsonb) to "game_server", "service_role";
grant execute on function "player"."hand_in_for_silver"(bigint, integer, bigint, integer, bigint, date, text, integer) to "game_server", "service_role";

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
        ('merchant_finds', false, 'log'),
        ('pet_arena_rankings', false, 'ranking against others'),
        ('pet_arena_rewards', false, 'paid once a season'),
        ('ranking_hidden', false, 'a decision of an operator, stays after going back'),
        ('ranking_snapshot_rows', false, 'ranking against others'),
        ('shop_purchases', false, 'log'),
        ('support_requests', false, 'log'),
        ('trade_items', false, 'two players')
$function$

;
