create table "player"."character_bounty_boards" (
    "character_id" bigint primary key references "player"."characters" ("id") on delete cascade,
    "day" date not null,
    "offers" jsonb not null default '[]'::jsonb check (jsonb_typeof("offers") = 'array'),
    "colors" jsonb not null default '{}'::jsonb check (jsonb_typeof("colors") = 'object')
);
grant select, insert, update, delete on table "player"."character_bounty_boards" to "game_server";

create or replace function "player"."get_bounty_board"(p_character_id bigint)
returns setof "player"."character_bounty_boards"
language sql stable set search_path to ''
as $function$
    select * from "player"."character_bounty_boards" where "character_id" = p_character_id;
$function$;

create or replace function "player"."save_bounty_board"(p_character_id bigint, p_day date, p_offers jsonb, p_colors jsonb)
returns void
language sql set search_path to ''
as $function$
    insert into "player"."character_bounty_boards" ("character_id", "day", "offers", "colors")
    values (p_character_id, p_day, p_offers, p_colors)
    on conflict ("character_id") do update
    set "day" = excluded."day", "offers" = excluded."offers", "colors" = excluded."colors";
$function$;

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
$function$;
