SET local check_function_bodies = off;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'game_server') THEN
    CREATE ROLE "game_server" WITH NOSUPERUSER INHERIT NOCREATEROLE NOCREATEDB NOLOGIN NOREPLICATION BYPASSRLS;
  END IF;
END
$$;

REVOKE ALL ON FUNCTION "data"."get_activity_config"(integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "data"."get_activity_config"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "data"."get_daily_signin_lucky_tier"(smallint, smallint, smallint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "data"."get_daily_signin_lucky_tier"(smallint, smallint, smallint) TO "game_server";

REVOKE ALL ON FUNCTION "data"."list_active_boss_loot"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "data"."list_active_boss_loot"() TO "game_server";

REVOKE ALL ON FUNCTION "data"."list_active_schedule_bosses"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "data"."list_active_schedule_bosses"() TO "game_server";

REVOKE ALL ON FUNCTION "data"."list_activity_configs"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "data"."list_activity_configs"() TO "game_server";

REVOKE ALL ON FUNCTION "data"."list_daily_act_award_rewards"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "data"."list_daily_act_award_rewards"() TO "game_server";

REVOKE ALL ON FUNCTION "data"."list_daily_signin_lucky_tiers"(smallint, smallint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "data"."list_daily_signin_lucky_tiers"(smallint, smallint) TO "game_server";

REVOKE ALL ON FUNCTION "data"."list_daily_signin_rewards"(smallint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "data"."list_daily_signin_rewards"(smallint) TO "game_server";

REVOKE ALL ON FUNCTION "data"."lookup_schedule_boss_by_daily_id"(integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "data"."lookup_schedule_boss_by_daily_id"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."add_character_title"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."add_character_title"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."add_guild_member"(bigint, bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."add_guild_member"(bigint, bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."add_guild_member_contribution"(bigint, bigint, bigint, bigint, bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."add_guild_member_contribution"(bigint, bigint, bigint, bigint, bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."change_relationship_type"(bigint, smallint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."change_relationship_type"(bigint, smallint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."character_exists_by_name"(text) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."character_exists_by_name"(text) TO "game_server";

REVOKE ALL ON FUNCTION "player"."check_currency_ledger"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."check_currency_ledger"() TO "game_server";

REVOKE ALL ON FUNCTION "player"."claim_character_daily_act_award"(bigint, date, smallint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."claim_character_daily_act_award"(bigint, date, smallint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."clear_character_following_pets"(bigint, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."clear_character_following_pets"(bigint, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."count_character_items_by_slot_type"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."count_character_items_by_slot_type"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."count_character_pets"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."count_character_pets"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."count_game_data_rows"(text) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."count_game_data_rows"(text) TO "game_server";

REVOKE ALL ON FUNCTION "player"."create_block_relationship"(bigint, bigint, text) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."create_block_relationship"(bigint, bigint, text) TO "game_server";

REVOKE ALL
  ON FUNCTION
    "player"."create_character"(uuid, text, integer, integer, integer, bigint, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    bigint,
    bigint,
    bigint,
    bigint,
    text,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    jsonb,
    jsonb,
    integer,
    integer,
    integer,
    integer,
    bigint,
    bigint,
    text, integer, boolean, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, timestamp WITH time zone, timestamp WITH time zone, bigint)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION
    "player"."create_character"(uuid, text, integer, integer, integer, bigint, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    bigint,
    bigint,
    bigint,
    bigint,
    text,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    jsonb,
    jsonb,
    integer,
    integer,
    integer,
    integer,
    bigint,
    bigint,
    text, integer, boolean, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, timestamp WITH time zone, timestamp WITH time zone, bigint)
  TO "game_server";

REVOKE ALL
  ON FUNCTION "player"."create_character_full"(uuid, character varying, integer, integer, integer, integer, integer, integer, integer, integer, integer, timestamp
    WITH time zone,
    text,
    integer,
    timestamp WITH time zone,
    timestamp WITH time zone,
    bigint,
    integer,
    bigint,
    integer,
    bigint,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, text, integer, boolean, bigint, jsonb, boolean, jsonb, jsonb)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "player"."create_character_full"(uuid, character varying, integer, integer, integer, integer, integer, integer, integer, integer, integer, timestamp
    WITH time zone,
    text,
    integer,
    timestamp WITH time zone,
    timestamp WITH time zone,
    bigint,
    integer,
    bigint,
    integer,
    bigint,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, text, integer, boolean, bigint, jsonb, boolean, jsonb, jsonb)
  TO "game_server";

REVOKE ALL
  ON FUNCTION "player"."create_character_item"(bigint, integer, integer, integer, integer, integer, boolean, integer, integer, integer, integer, integer, jsonb, timestamp
    WITH time zone, timestamp WITH time zone)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "player"."create_character_item"(bigint, integer, integer, integer, integer, integer, boolean, integer, integer, integer, integer, integer, jsonb, timestamp
    WITH time zone, timestamp WITH time zone)
  TO "game_server";

REVOKE ALL
  ON FUNCTION
    "player"."create_character_pet"(bigint, integer, text, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, double
    precision, double precision, integer, integer, integer, integer, integer, integer, integer, boolean, boolean, jsonb, timestamp WITH time zone, timestamp WITH time zone)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION
    "player"."create_character_pet"(bigint, integer, text, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, double
    precision, double precision, integer, integer, integer, integer, integer, integer, integer, boolean, boolean, jsonb, timestamp WITH time zone, timestamp WITH time zone)
  TO "game_server";

REVOKE ALL
  ON FUNCTION
    "player"."create_character_pet"(bigint, integer, text, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, double
    precision,
    double precision,
    integer, integer, integer, integer, integer, integer, integer, boolean, boolean, jsonb, timestamp WITH time zone, timestamp WITH time zone, integer, integer, integer)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION
    "player"."create_character_pet"(bigint, integer, text, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, double
    precision,
    double precision,
    integer, integer, integer, integer, integer, integer, integer, boolean, boolean, jsonb, timestamp WITH time zone, timestamp WITH time zone, integer, integer, integer)
  TO "game_server";

REVOKE ALL
  ON FUNCTION
    "player"."create_character_pet"(bigint, integer, text, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, double
    precision,
    double precision,
    integer, integer, integer, integer, integer, integer, integer, boolean, boolean, jsonb, timestamp WITH time zone, timestamp WITH time zone, integer, integer, integer, integer)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION
    "player"."create_character_pet"(bigint, integer, text, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, double
    precision,
    double precision,
    integer, integer, integer, integer, integer, integer, integer, boolean, boolean, jsonb, timestamp WITH time zone, timestamp WITH time zone, integer, integer, integer, integer)
  TO "game_server";

REVOKE ALL ON FUNCTION "player"."create_character_skill"(bigint, integer, integer, integer, integer, boolean, timestamp WITH time zone, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "player"."create_character_skill"(bigint, integer, integer, integer, integer, boolean, timestamp WITH time zone, timestamp WITH time zone)
  TO "game_server";

REVOKE ALL ON FUNCTION "player"."create_friend_relationship"(bigint, bigint, integer, text, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."create_friend_relationship"(bigint, bigint, integer, text, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."create_guild"(text, bigint, integer, bigint, integer, integer, integer, bigint, bigint, text, text, integer, boolean, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."create_guild"(text, bigint, integer, bigint, integer, integer, integer, bigint, bigint, text, text, integer, boolean, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."create_guild_application"(bigint, bigint, text, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."create_guild_application"(bigint, bigint, text, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."create_initial_battle_log"(integer, jsonb, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."create_initial_battle_log"(integer, jsonb, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."create_marriage"(bigint, bigint, integer, integer, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."create_marriage"(bigint, bigint, integer, integer, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."create_npc"(integer, text, integer, integer, integer, integer, integer, integer, integer, boolean) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."create_npc"(integer, text, integer, integer, integer, integer, integer, integer, integer, boolean) TO "game_server";

REVOKE ALL
  ON FUNCTION "player"."create_pet_arena_battle"(bigint, bigint, bigint, bigint, integer, integer, bigint, integer, jsonb, integer, timestamp WITH time zone)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "player"."create_pet_arena_battle"(bigint, bigint, bigint, bigint, integer, integer, bigint, integer, jsonb, integer, timestamp WITH time zone)
  TO "game_server";

REVOKE ALL
  ON FUNCTION "player"."create_pet_arena_ranking"(bigint, bigint, integer, integer, integer, integer, integer, integer, integer, integer, timestamp WITH time zone, timestamp
    WITH time zone, timestamp WITH time zone, timestamp WITH time zone)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "player"."create_pet_arena_ranking"(bigint, bigint, integer, integer, integer, integer, integer, integer, integer, integer, timestamp WITH time zone, timestamp
    WITH time zone, timestamp WITH time zone, timestamp WITH time zone)
  TO "game_server";

REVOKE ALL
  ON FUNCTION "player"."create_quest_progress"(bigint, integer, integer, jsonb, timestamp WITH time zone, timestamp WITH time zone, timestamp WITH time zone, integer, timestamp
    WITH time zone)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "player"."create_quest_progress"(bigint, integer, integer, jsonb, timestamp WITH time zone, timestamp WITH time zone, timestamp WITH time zone, integer, timestamp
    WITH time zone)
  TO "game_server";

REVOKE ALL
  ON FUNCTION "player"."create_scene_item"(integer, integer, integer, integer, integer, bigint, timestamp WITHOUT time zone, timestamp WITHOUT time zone, boolean)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "player"."create_scene_item"(integer, integer, integer, integer, integer, bigint, timestamp WITHOUT time zone, timestamp WITHOUT time zone, boolean)
  TO "game_server";

REVOKE ALL ON FUNCTION "player"."create_typed_relationship"(bigint, bigint, smallint, integer, text, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."create_typed_relationship"(bigint, bigint, smallint, integer, text, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."currency_report"(timestamp WITH time zone, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."currency_report"(timestamp WITH time zone, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."deactivate_character_quest_loop"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."deactivate_character_quest_loop"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_character"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_character"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_character_buff"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_character_buff"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_character_farm_plot"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_character_farm_plot"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_character_item"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_character_item"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_character_items_by_character"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_character_items_by_character"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_character_pet"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_character_pet"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_character_quest"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_character_quest"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_character_skill"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_character_skill"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_expired_character_buffs"(bigint, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_expired_character_buffs"(bigint, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_expired_scene_items"(timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_expired_scene_items"(timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_game_data_template"(text, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_game_data_template"(text, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_game_data_templates_by_table"(text) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_game_data_templates_by_table"(text) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_guild"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_guild"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_guild_application"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_guild_application"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_guild_warehouse_slot"(bigint, bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_guild_warehouse_slot"(bigint, bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_magic_estate_replay"(bigint, bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_magic_estate_replay"(bigint, bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_npc"(integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_npc"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_relationship"(bigint, bigint, smallint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_relationship"(bigint, bigint, smallint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_relationship_by_id"(bigint, bigint, smallint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_relationship_by_id"(bigint, bigint, smallint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_relationship_by_id"(bigint, smallint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_relationship_by_id"(bigint, smallint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_relationship_by_id_any"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_relationship_by_id_any"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_scene_item"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_scene_item"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."delete_scene_items_by_map"(integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."delete_scene_items_by_map"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."execute_trade"(bigint, bigint, bigint, bigint, jsonb, bigint, bigint, jsonb) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."execute_trade"(bigint, bigint, bigint, bigint, jsonb, bigint, bigint, jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "player"."fetch_due_schedule_boss_spawns"(timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."fetch_due_schedule_boss_spawns"(timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."find_marriage_by_partner"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."find_marriage_by_partner"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."find_pet_arena_opponents"(integer, bigint, integer, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."find_pet_arena_opponents"(integer, bigint, integer, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_active_mount"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_active_mount"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_active_special_title"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_active_special_title"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_active_title"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_active_title"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_battle_log_by_id"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_battle_log_by_id"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_battle_logs_by_participant"(text, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_battle_logs_by_participant"(text, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_blacklist_relationship_by_id"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_blacklist_relationship_by_id"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_blacklist_relationships"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_blacklist_relationships"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_buff"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_buff"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_class_progress"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_class_progress"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_currencies"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_currencies"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_daily_act"(bigint, date) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_daily_act"(bigint, date) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_daily_signin"(bigint, integer, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_daily_signin"(bigint, integer, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_farm_plot"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_farm_plot"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_farm_plots"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_farm_plots"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_id_by_name"(text) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_id_by_name"(text) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_interface_settings"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_interface_settings"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_item_by_id"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_item_by_id"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_item_by_slot"(bigint, integer, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_item_by_slot"(bigint, integer, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_item_slot_indexes"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_item_slot_indexes"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_items_by_character"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_items_by_character"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_items_by_slot_type"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_items_by_slot_type"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_name_by_id"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_name_by_id"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_pet_by_id"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_pet_by_id"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_pets_by_character"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_pets_by_character"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_progression"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_progression"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_quest_loops"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_quest_loops"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_quests"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_quests"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_quests_by_status"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_quests_by_status"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_relationships"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_relationships"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_skill_by_id"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_skill_by_id"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_skill_by_skill_id"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_skill_by_skill_id"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_skill_by_slot"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_skill_by_slot"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_skills_by_character"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_skills_by_character"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_social_info"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_social_info"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_special_titles"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_special_titles"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_character_titles"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_character_titles"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_completed_quest_ids"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_completed_quest_ids"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_completed_quest_ids_with_date"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_completed_quest_ids_with_date"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_farm_plots_by_npc_ids"(integer[]) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_farm_plots_by_npc_ids"(integer[]) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_following_character_pet"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_following_character_pet"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_friend_relationship_by_id"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_friend_relationship_by_id"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_friend_relationships"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_friend_relationships"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_game_data_row"(text, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_game_data_row"(text, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_guild_application_by_character"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_guild_application_by_character"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_guild_application_detailed"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_guild_application_detailed"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_guild_by_id"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_guild_by_id"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_guild_by_member_id"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_guild_by_member_id"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_guild_by_name"(text) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_guild_by_name"(text) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_guild_member_detailed"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_guild_member_detailed"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_guild_members"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_guild_members"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_item_instance_client"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_item_instance_client"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_latest_farm_plot"(integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_latest_farm_plot"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_magic_estate_profile"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_magic_estate_profile"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_npc_by_id"(integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_npc_by_id"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_npcs_by_map"(integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_npcs_by_map"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_npcs_by_template_id"(integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_npcs_by_template_id"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_pet_arena_battle"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_pet_arena_battle"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_pet_arena_battle_history"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_pet_arena_battle_history"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_pet_arena_rank"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_pet_arena_rank"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_pet_arena_ranking"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_pet_arena_ranking"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_pet_arena_reward"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_pet_arena_reward"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_pet_client"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_pet_client"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_ppve_rank"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_ppve_rank"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_quest_progress_by_character"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_quest_progress_by_character"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_quest_progress_by_id"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_quest_progress_by_id"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_recent_battle_logs"(integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_recent_battle_logs"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_scene_item_by_id"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_scene_item_by_id"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_scene_items_by_map"(integer, timestamp WITHOUT time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_scene_items_by_map"(integer, timestamp WITHOUT time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_scene_items_by_owner"(bigint, timestamp WITHOUT time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_scene_items_by_owner"(bigint, timestamp WITHOUT time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_schedule_boss_state"(integer, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_schedule_boss_state"(integer, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_top_pet_arena_rankings"(integer, integer, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_top_pet_arena_rankings"(integer, integer, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."get_typed_relationships"(bigint, smallint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."get_typed_relationships"(bigint, smallint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."has_character_skill"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."has_character_skill"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."has_title"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."has_title"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."increment_character_daily_act_task"(bigint, date, text, integer, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."increment_character_daily_act_task"(bigint, date, text, integer, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."insert_guild_log"(bigint, integer, bigint, bigint, jsonb) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."insert_guild_log"(bigint, integer, bigint, bigint, jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "player"."insert_missing_schedule_boss_states"(jsonb) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."insert_missing_schedule_boss_states"(jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_alive_schedule_bosses"(integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_alive_schedule_bosses"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_character_achievements"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_character_achievements"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_character_buffs"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_character_buffs"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_character_details"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_character_details"() TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_character_feature_states"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_character_feature_states"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_claimed_character_achievements"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_claimed_character_achievements"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_game_data_rows"(text) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_game_data_rows"(text) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_guild_applications_detailed"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_guild_applications_detailed"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_guild_members_detailed"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_guild_members_detailed"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_guild_skill_ids"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_guild_skill_ids"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_guild_skill_levels"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_guild_skill_levels"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_guild_warehouse_slots"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_guild_warehouse_slots"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_guilds_full"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_guilds_full"() TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_magic_estate_bag"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_magic_estate_bag"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_magic_estate_logs"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_magic_estate_logs"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_magic_estate_replays"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_magic_estate_replays"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_magic_estate_slots"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_magic_estate_slots"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_marriage_ranks"(integer, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_marriage_ranks"(integer, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_pet_clients"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_pet_clients"() TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_pet_feature_states"(bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_pet_feature_states"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."list_schedule_boss_keys"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_schedule_boss_keys"() TO "game_server";

REVOKE ALL ON FUNCTION "player"."load_latest_guild_log_details"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."load_latest_guild_log_details"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."mark_character_achievement_claimed"(bigint, integer, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."mark_character_achievement_claimed"(bigint, integer, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."mark_character_achievement_completed"(bigint, integer, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."mark_character_achievement_completed"(bigint, integer, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."mark_schedule_boss_alive"(integer, integer, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."mark_schedule_boss_alive"(integer, integer, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."mark_schedule_boss_killed"(integer, integer, bigint, timestamp WITH time zone, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."mark_schedule_boss_killed"(integer, integer, bigint, timestamp WITH time zone, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."move_character_item"(bigint, integer, integer, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."move_character_item"(bigint, integer, integer, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."move_traded_items"(bigint, bigint, jsonb) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."move_traded_items"(bigint, bigint, jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "player"."ppve_challenge_next_floor"(bigint, integer, integer, text) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."ppve_challenge_next_floor"(bigint, integer, integer, text) TO "game_server";

REVOKE ALL ON FUNCTION "player"."prepare_ledger_partitions"(integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."prepare_ledger_partitions"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."query_characters_full"(bigint, uuid, integer, character varying) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."query_characters_full"(bigint, uuid, integer, character varying) TO "game_server";

REVOKE ALL ON FUNCTION "player"."record_currency_change"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."record_currency_change"() TO "game_server";

REVOKE ALL ON FUNCTION "player"."record_item_change"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."record_item_change"() TO "game_server";

REVOKE ALL ON FUNCTION "player"."record_quest_history"(bigint, integer, timestamp WITH time zone, jsonb) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."record_quest_history"(bigint, integer, timestamp WITH time zone, jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "player"."record_wallet_change"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."record_wallet_change"() TO "game_server";

REVOKE ALL ON FUNCTION "player"."relationship_exists"(bigint, bigint, smallint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."relationship_exists"(bigint, bigint, smallint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."remove_guild_member"(bigint, bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."remove_guild_member"(bigint, bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."revert_character_daily_act_award"(bigint, date, smallint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."revert_character_daily_act_award"(bigint, date, smallint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."save_battle_log"(integer, jsonb, jsonb, jsonb, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."save_battle_log"(integer, jsonb, jsonb, jsonb, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."save_character_currencies"(bigint, jsonb) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."save_character_currencies"(bigint, jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "player"."save_magic_estate_log"(bigint, bigint, integer, boolean, bigint, bigint, text, integer, integer, boolean, bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."save_magic_estate_log"(bigint, bigint, integer, boolean, bigint, bigint, text, integer, integer, boolean, bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."save_magic_estate_replay"(bigint, bigint, text, text) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."save_magic_estate_replay"(bigint, bigint, text, text) TO "game_server";

REVOKE ALL ON FUNCTION "player"."set_active_special_title"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."set_active_special_title"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."set_active_title"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."set_active_title"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."set_guild_member_contribution"(bigint, bigint, bigint, bigint, bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."set_guild_member_contribution"(bigint, bigint, bigint, bigint, bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."set_npc_active"(integer, boolean) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."set_npc_active"(integer, boolean) TO "game_server";

REVOKE ALL ON FUNCTION "player"."set_pet_follow_state"(bigint, boolean, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."set_pet_follow_state"(bigint, boolean, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."touch_character_daily_act_login"(bigint, date, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."touch_character_daily_act_login"(bigint, date, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_battle_log"(bigint, jsonb, jsonb, jsonb) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_battle_log"(bigint, jsonb, jsonb, jsonb) TO "game_server";

REVOKE ALL
  ON FUNCTION
    "player"."update_character"(bigint, text, integer, integer, integer, bigint, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    bigint,
    bigint,
    bigint,
    bigint,
    integer,
    timestamp WITH time zone,
    bigint,
    jsonb,
    boolean,
    text,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    jsonb,
    jsonb,
    integer,
    integer,
    integer,
    integer, bigint, bigint, text, integer, boolean, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, timestamp WITH time zone, bigint)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION
    "player"."update_character"(bigint, text, integer, integer, integer, bigint, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    bigint,
    bigint,
    bigint,
    bigint,
    integer,
    timestamp WITH time zone,
    bigint,
    jsonb,
    boolean,
    text,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    jsonb,
    jsonb,
    integer,
    integer,
    integer,
    integer, bigint, bigint, text, integer, boolean, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, timestamp WITH time zone, bigint)
  TO "game_server";

REVOKE ALL
  ON FUNCTION "player"."update_character_full"(bigint, character varying, integer, integer, integer, integer, integer, integer, integer, integer, integer, timestamp
    WITH time zone,
    text,
    integer,
    timestamp WITH time zone,
    bigint,
    integer,
    bigint,
    integer,
    bigint,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, text, integer, boolean, bigint, jsonb, boolean, jsonb, jsonb)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "player"."update_character_full"(bigint, character varying, integer, integer, integer, integer, integer, integer, integer, integer, integer, timestamp
    WITH time zone,
    text,
    integer,
    timestamp WITH time zone,
    bigint,
    integer,
    bigint,
    integer,
    bigint,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    integer,
    bigint,
    bigint,
    bigint,
    bigint,
    bigint,
    integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, text, integer, boolean, bigint, jsonb, boolean, jsonb, jsonb)
  TO "game_server";

REVOKE ALL
  ON FUNCTION "player"."update_character_item"(bigint, integer, integer, integer, integer, integer, boolean, integer, integer, integer, integer, integer, jsonb, timestamp
    WITH time zone)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "player"."update_character_item"(bigint, integer, integer, integer, integer, integer, boolean, integer, integer, integer, integer, integer, jsonb, timestamp
    WITH time zone)
  TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_character_item_stack"(bigint, integer, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_character_item_stack"(bigint, integer, timestamp WITH time zone) TO "game_server";

REVOKE ALL
  ON FUNCTION
    "player"."update_character_pet"(bigint, integer, text, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, double
    precision, double precision, integer, integer, integer, integer, integer, integer, integer, boolean, boolean, jsonb, timestamp WITH time zone)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION
    "player"."update_character_pet"(bigint, integer, text, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, double
    precision, double precision, integer, integer, integer, integer, integer, integer, integer, boolean, boolean, jsonb, timestamp WITH time zone)
  TO "game_server";

REVOKE ALL
  ON FUNCTION
    "player"."update_character_pet"(bigint, integer, text, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, double
    precision, double precision, integer, integer, integer, integer, integer, integer, integer, boolean, boolean, jsonb, timestamp WITH time zone, integer, integer, integer)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION
    "player"."update_character_pet"(bigint, integer, text, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, double
    precision, double precision, integer, integer, integer, integer, integer, integer, integer, boolean, boolean, jsonb, timestamp WITH time zone, integer, integer, integer)
  TO "game_server";

REVOKE ALL
  ON FUNCTION
    "player"."update_character_pet"(bigint, integer, text, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, double
    precision,
    double precision, integer, integer, integer, integer, integer, integer, integer, boolean, boolean, jsonb, timestamp WITH time zone, integer, integer, integer, integer)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION
    "player"."update_character_pet"(bigint, integer, text, integer, bigint, integer, integer, integer, integer, integer, integer, integer, integer, integer, integer, double
    precision,
    double precision, integer, integer, integer, integer, integer, integer, integer, boolean, boolean, jsonb, timestamp WITH time zone, integer, integer, integer, integer)
  TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_character_position"(bigint, integer, integer, integer, integer, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_character_position"(bigint, integer, integer, integer, integer, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_character_skill"(bigint, integer, integer, integer, integer, boolean, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_character_skill"(bigint, integer, integer, integer, integer, boolean, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_character_skill_cooldown"(bigint, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_character_skill_cooldown"(bigint, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_character_skill_slot"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_character_skill_slot"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_character_vitals"(bigint, integer, integer, integer, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_character_vitals"(bigint, integer, integer, integer, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_guild"(text, integer, bigint, integer, integer, bigint, text, text, integer, boolean, bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_guild"(text, integer, bigint, integer, integer, bigint, text, text, integer, boolean, bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_guild_leader"(bigint, bigint, bigint, integer, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_guild_leader"(bigint, bigint, bigint, integer, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_guild_member_rank"(bigint, bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_guild_member_rank"(bigint, bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_guild_warehouse_slot"(bigint, bigint, integer, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_guild_warehouse_slot"(bigint, bigint, integer, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_npc"(integer, integer, text, integer, integer, integer, integer, integer, integer, integer, boolean) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_npc"(integer, integer, text, integer, integer, integer, integer, integer, integer, integer, boolean) TO "game_server";

REVOKE ALL
  ON FUNCTION "player"."update_pet_arena_ranking"(bigint, bigint, integer, integer, integer, integer, integer, integer, timestamp WITH time zone, timestamp
    WITH time zone, timestamp WITH time zone)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "player"."update_pet_arena_ranking"(bigint, bigint, integer, integer, integer, integer, integer, integer, timestamp WITH time zone, timestamp
    WITH time zone, timestamp WITH time zone)
  TO "game_server";

REVOKE ALL
  ON FUNCTION "player"."update_quest_progress"(bigint, integer, jsonb, timestamp WITH time zone, timestamp WITH time zone, integer, timestamp WITH time zone)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "player"."update_quest_progress"(bigint, integer, jsonb, timestamp WITH time zone, timestamp WITH time zone, integer, timestamp WITH time zone)
  TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_relationship_group"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_relationship_group"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_relationship_intimacy"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_relationship_intimacy"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."update_relationship_nickname"(bigint, text) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."update_relationship_nickname"(bigint, text) TO "game_server";

REVOKE ALL
  ON FUNCTION "player"."upsert_character_achievement"(bigint, integer, integer, integer, boolean, boolean, timestamp WITH time zone, timestamp WITH time zone)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "player"."upsert_character_achievement"(bigint, integer, integer, integer, boolean, boolean, timestamp WITH time zone, timestamp WITH time zone)
  TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_character_buff"(bigint, integer, integer, text, integer, timestamp WITH time zone, integer, integer, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_character_buff"(bigint, integer, integer, text, integer, timestamp WITH time zone, integer, integer, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_character_class_progress"(bigint, smallint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_character_class_progress"(bigint, smallint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_character_currency"(bigint, integer, bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_character_currency"(bigint, integer, bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_character_daily_signin"(bigint, integer, integer, integer, integer, bigint, boolean, boolean) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_character_daily_signin"(bigint, integer, integer, integer, integer, bigint, boolean, boolean) TO "game_server";

REVOKE ALL
  ON FUNCTION "player"."upsert_character_farm_plot"(bigint, integer, integer, integer, integer, integer, bigint[], timestamp WITH time zone, timestamp WITH time zone)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "player"."upsert_character_farm_plot"(bigint, integer, integer, integer, integer, integer, bigint[], timestamp WITH time zone, timestamp WITH time zone)
  TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_character_feature_state"(bigint, text, jsonb) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_character_feature_state"(bigint, text, jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_character_interface_settings"(bigint, jsonb) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_character_interface_settings"(bigint, jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_character_quest_loop"(bigint, integer, integer, bigint, boolean, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_character_quest_loop"(bigint, integer, integer, bigint, boolean, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_character_soul_progression"(bigint, integer, bigint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_character_soul_progression"(bigint, integer, bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_game_data_template"(text, integer, jsonb) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_game_data_template"(text, integer, jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_guild_skill"(bigint, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_guild_skill"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_guild_warehouse_material"(bigint, integer, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_guild_warehouse_material"(bigint, integer, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_magic_estate_full"(bigint, integer, integer, integer, integer, integer, integer, jsonb, jsonb) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_magic_estate_full"(bigint, integer, integer, integer, integer, integer, integer, jsonb, jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_pet_arena_reward"(bigint, integer, integer, integer, jsonb, timestamp WITH time zone, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_pet_arena_reward"(bigint, integer, integer, integer, jsonb, timestamp WITH time zone, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_pet_feature_state"(bigint, text, jsonb) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_pet_feature_state"(bigint, text, jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "player"."upsert_schedule_boss_state"(integer, integer, boolean, timestamp WITH time zone, bigint, timestamp WITH time zone, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "player"."upsert_schedule_boss_state"(integer, integer, boolean, timestamp WITH time zone, bigint, timestamp WITH time zone, integer) TO "game_server";

REVOKE ALL ON FUNCTION "public"."account_exists_by_username"(text) FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."account_exists_by_username"(text) TO "game_server";

REVOKE ALL
  ON FUNCTION "public"."create_account"(uuid, text, text, text, text, integer, integer, boolean, text, timestamp WITH time zone, timestamp WITH time zone, timestamp WITH time zone)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "public"."create_account"(uuid, text, text, text, text, integer, integer, boolean, text, timestamp WITH time zone, timestamp WITH time zone, timestamp WITH time zone)
  TO "game_server";

REVOKE ALL ON FUNCTION "public"."delete_gateway_config"(smallint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."delete_gateway_config"(smallint) TO "game_server";

REVOKE ALL ON FUNCTION "public"."delete_kv_setting"(text, text) FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."delete_kv_setting"(text, text) TO "game_server";

REVOKE ALL ON FUNCTION "public"."get_account_by_id"(uuid) FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."get_account_by_id"(uuid) TO "game_server";

REVOKE ALL ON FUNCTION "public"."get_account_by_username"(text) FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."get_account_by_username"(text) TO "game_server";

REVOKE ALL ON FUNCTION "public"."is_admin"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."is_admin"() TO "game_server";

REVOKE ALL ON FUNCTION "public"."list_game_tuning"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."list_game_tuning"() TO "game_server";

REVOKE ALL ON FUNCTION "public"."list_gateway_config"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."list_gateway_config"() TO "game_server";

REVOKE ALL ON FUNCTION "public"."list_gm_settings"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."list_gm_settings"() TO "game_server";

REVOKE ALL ON FUNCTION "public"."list_server_settings"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."list_server_settings"() TO "game_server";

REVOKE ALL ON FUNCTION "public"."notify_config_change"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."notify_config_change"() TO "game_server";

REVOKE ALL ON FUNCTION "public"."set_kv_setting"(text, text, jsonb, text, text) FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."set_kv_setting"(text, text, jsonb, text, text) TO "game_server";

REVOKE ALL ON FUNCTION "public"."touch_updated_at"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."touch_updated_at"() TO "game_server";

REVOKE ALL
  ON FUNCTION "public"."update_account"(uuid, text, text, text, text, integer, integer, boolean, text, timestamp WITH time zone, timestamp WITH time zone)
  FROM "game_server";

GRANT EXECUTE
  ON FUNCTION "public"."update_account"(uuid, text, text, text, text, integer, integer, boolean, text, timestamp WITH time zone, timestamp WITH time zone)
  TO "game_server";

REVOKE ALL ON FUNCTION "public"."update_account_last_login"(uuid, timestamp WITH time zone) FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."update_account_last_login"(uuid, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "public"."update_updated_at_column"() FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."update_updated_at_column"() TO "game_server";

REVOKE ALL ON FUNCTION "public"."upsert_gateway_config"(smallint, text, text, integer, boolean, boolean, text, smallint) FROM "game_server";

GRANT EXECUTE ON FUNCTION "public"."upsert_gateway_config"(smallint, text, text, integer, boolean, boolean, text, smallint) TO "game_server";

REVOKE ALL ON FUNCTION "shop"."fn_apply_personal_refresh"(bigint, bigint, integer[], date, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "shop"."fn_apply_personal_refresh"(bigint, bigint, integer[], date, integer) TO "game_server";

REVOKE ALL ON FUNCTION "shop"."fn_get_or_seed_rotation"(bigint, timestamp WITH time zone, timestamp WITH time zone, bigint, integer[]) FROM "game_server";

GRANT EXECUTE ON FUNCTION "shop"."fn_get_or_seed_rotation"(bigint, timestamp WITH time zone, timestamp WITH time zone, bigint, integer[]) TO "game_server";

REVOKE ALL ON FUNCTION "shop"."fn_record_purchase"(bigint, bigint, integer, integer) FROM "game_server";

GRANT EXECUTE ON FUNCTION "shop"."fn_record_purchase"(bigint, bigint, integer, integer) TO "game_server";

REVOKE ALL ON SCHEMA "data" FROM "game_server";

GRANT USAGE ON SCHEMA "data" TO "game_server";

REVOKE ALL ON SCHEMA "player" FROM "game_server";

GRANT USAGE ON SCHEMA "player" TO "game_server";

REVOKE ALL ON SCHEMA "public" FROM "game_server";

GRANT USAGE ON SCHEMA "public" TO "game_server";

REVOKE ALL ON SCHEMA "shop" FROM "game_server";

GRANT USAGE ON SCHEMA "shop" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."auction_bids_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."auction_bids_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."auctions_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."auctions_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."battle_logs_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."battle_logs_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."blocks_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."blocks_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_achievements_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_achievements_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_buffs_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_buffs_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_currencies_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_currencies_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_decorations_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_decorations_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_fairies_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_fairies_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_farm_plots_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_farm_plots_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_flyers_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_flyers_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_items_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_items_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_loops_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_loops_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_magic_estate_logs_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_magic_estate_logs_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_mounts_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_mounts_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_pets_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_pets_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_quest_loops_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_quest_loops_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_quests_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_quests_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_runes_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_runes_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_shop_limits_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_shop_limits_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_skills_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_skills_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_titles_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_titles_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."characters_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."characters_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."chat_logs_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."chat_logs_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."currency_ledger_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."currency_ledger_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."friend_requests_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."friend_requests_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."friends_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."friends_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."game_data_templates_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."game_data_templates_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."guild_applications_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."guild_applications_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."guild_logs_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."guild_logs_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."guild_members_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."guild_members_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."guild_skills_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."guild_skills_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."guild_warehouse_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."guild_warehouse_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."guilds_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."guilds_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."item_ledger_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."item_ledger_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."item_souls_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."item_souls_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."mail_attachments_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."mail_attachments_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."mails_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."mails_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."marriage_audit_log_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."marriage_audit_log_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."marriages_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."marriages_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."npcs_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."npcs_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."pet_arena_battles_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."pet_arena_battles_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."pet_arena_rankings_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."pet_arena_rankings_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."pet_arena_rewards_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."pet_arena_rewards_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."pet_skills_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."pet_skills_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."quest_history_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."quest_history_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."scene_items_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."scene_items_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."shop_purchases_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."shop_purchases_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."trade_items_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."trade_items_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."trade_logs_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."trade_logs_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."trade_sessions_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "player"."trade_sessions_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "public"."giftcode_campaigns_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "public"."giftcode_campaigns_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "public"."giftcode_codes_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "public"."giftcode_codes_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "public"."giftcode_redemptions_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "public"."giftcode_redemptions_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "public"."giftcode_rewards_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "public"."giftcode_rewards_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "public"."login_history_id_seq" FROM "game_server";

GRANT SELECT, USAGE ON SEQUENCE "public"."login_history_id_seq" TO "game_server";

REVOKE ALL ON TABLE "data"."daily_act_award_rewards" FROM "game_server";

GRANT SELECT ON TABLE "data"."daily_act_award_rewards" TO "game_server";

REVOKE ALL ON TABLE "data"."daily_signin_lucky_tiers" FROM "game_server";

GRANT SELECT ON TABLE "data"."daily_signin_lucky_tiers" TO "game_server";

REVOKE ALL ON TABLE "data"."daily_signin_rewards" FROM "game_server";

GRANT SELECT ON TABLE "data"."daily_signin_rewards" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_achievement" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_achievement" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_achievement_require" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_achievement_require" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_activity" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_activity" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_answer" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_answer" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_artifact" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_artifact" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_awakening" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_awakening" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_awakening_skill" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_awakening_skill" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_boss_loot" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_boss_loot" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_buff" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_buff" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_building" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_building" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_carve" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_carve" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_carve_award" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_carve_award" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_carve_master" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_carve_master" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_class" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_class" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_creature" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_creature" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_creature_handbook" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_creature_handbook" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_creature_loot" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_creature_loot" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_creature_skill" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_creature_skill" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_creatureh_combine" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_creatureh_combine" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_creatureh_contain" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_creatureh_contain" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_creatureh_heart" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_creatureh_heart" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_creatureh_point" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_creatureh_point" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_credit" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_credit" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_deco_hole" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_deco_hole" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_deco_rune" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_deco_rune" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_deco_show" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_deco_show" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_diary" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_diary" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_dress" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_dress" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_equipt_suit" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_equipt_suit" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_equipt_template" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_equipt_template" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_explorer_medal" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_explorer_medal" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_extend_position" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_extend_position" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_fairy_tempalte" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_fairy_tempalte" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_feast" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_feast" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_guide" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_guide" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_heiyaoshi_area" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_heiyaoshi_area" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_heiyaoshi_area_attribute" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_heiyaoshi_area_attribute" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_heiyaoshi_full_buff" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_heiyaoshi_full_buff" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_heiyaoshi_point" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_heiyaoshi_point" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_heiyaoshi_point_link" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_heiyaoshi_point_link" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_item_award" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_item_award" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_item_template" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_item_template" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_map" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_map" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_map_cell" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_map_cell" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_map_creature" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_map_creature" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_maze" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_maze" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_medal" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_medal" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_mevent_map" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_mevent_map" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_mevent_type" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_mevent_type" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_mineral_template" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_mineral_template" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_mount" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_mount" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_mount_dress" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_mount_dress" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_mystre" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_mystre" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_mystre_recipe" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_mystre_recipe" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_mytc_detail" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_mytc_detail" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_mytc_suit" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_mytc_suit" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_name_lib" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_name_lib" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_npc" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_npc" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_npc_creature" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_npc_creature" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_npc_skill" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_npc_skill" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_pet_contract" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_pet_contract" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_pet_guard" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_pet_guard" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_pet_soul" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_pet_soul" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_pet_stone" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_pet_stone" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_pet_talent" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_pet_talent" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_plan" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_plan" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_pm_right" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_pm_right" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_prs_chip" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_prs_chip" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_prs_show" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_prs_show" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_prs_tree" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_prs_tree" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_quest" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_quest" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_quest_award" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_quest_award" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_quest_loop" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_quest_loop" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_quest_pre" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_quest_pre" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_quest_require" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_quest_require" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_recipe" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_recipe" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_recipe_plan" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_recipe_plan" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_recycling" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_recycling" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_rune_chip" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_rune_chip" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_sceneitem_instance" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_sceneitem_instance" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_sceneitem_template" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_sceneitem_template" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_schedule_boss" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_schedule_boss" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_shop" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_shop" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_shop_slot" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_shop_slot" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_skill" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_skill" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_skill_kind" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_skill_kind" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_skill_pool" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_skill_pool" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_skill_type" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_skill_type" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_soul" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_soul" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_stars_template" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_stars_template" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_stat_feature" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_stat_feature" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_sublimation" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_sublimation" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_sublimation_pet" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_sublimation_pet" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_title" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_title" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_war_map" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_war_map" TO "game_server";

REVOKE ALL ON TABLE "data"."data_tbl_war_sprite" FROM "game_server";

GRANT SELECT ON TABLE "data"."data_tbl_war_sprite" TO "game_server";

REVOKE ALL ON TABLE "player"."auction_bids" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."auction_bids" TO "game_server";

REVOKE ALL ON TABLE "player"."auctions" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."auctions" TO "game_server";

REVOKE ALL ON TABLE "player"."battle_logs" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."battle_logs" TO "game_server";

REVOKE ALL ON TABLE "player"."blocks" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."blocks" TO "game_server";

REVOKE ALL ON TABLE "player"."character_achievements" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_achievements" TO "game_server";

REVOKE ALL ON TABLE "player"."character_attributes" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_attributes" TO "game_server";

REVOKE ALL ON TABLE "player"."character_buffs" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_buffs" TO "game_server";

REVOKE ALL ON TABLE "player"."character_currencies" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_currencies" TO "game_server";

REVOKE ALL ON TABLE "player"."character_daily_act" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_daily_act" TO "game_server";

REVOKE ALL ON TABLE "player"."character_daily_signins" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_daily_signins" TO "game_server";

REVOKE ALL ON TABLE "player"."character_decorations" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_decorations" TO "game_server";

REVOKE ALL ON TABLE "player"."character_fairies" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_fairies" TO "game_server";

REVOKE ALL ON TABLE "player"."character_farm_plots" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_farm_plots" TO "game_server";

REVOKE ALL ON TABLE "player"."character_feature_states" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_feature_states" TO "game_server";

REVOKE ALL ON TABLE "player"."character_flyers" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_flyers" TO "game_server";

REVOKE ALL ON TABLE "player"."character_interface_settings" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_interface_settings" TO "game_server";

REVOKE ALL ON TABLE "player"."character_items" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_items" TO "game_server";

REVOKE ALL ON TABLE "player"."character_life_skills" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_life_skills" TO "game_server";

REVOKE ALL ON TABLE "player"."character_loops" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_loops" TO "game_server";

REVOKE ALL ON TABLE "player"."character_magic_estate_bag" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_magic_estate_bag" TO "game_server";

REVOKE ALL ON TABLE "player"."character_magic_estate_logs" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_magic_estate_logs" TO "game_server";

REVOKE ALL ON TABLE "player"."character_magic_estate_replays" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_magic_estate_replays" TO "game_server";

REVOKE ALL ON TABLE "player"."character_magic_estate_slots" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_magic_estate_slots" TO "game_server";

REVOKE ALL ON TABLE "player"."character_magic_estates" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_magic_estates" TO "game_server";

REVOKE ALL ON TABLE "player"."character_mounts" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_mounts" TO "game_server";

REVOKE ALL ON TABLE "player"."character_pet_arena_entries" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_pet_arena_entries" TO "game_server";

REVOKE ALL ON TABLE "player"."character_pet_fight_configs" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_pet_fight_configs" TO "game_server";

REVOKE ALL ON TABLE "player"."character_pets" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_pets" TO "game_server";

REVOKE ALL ON TABLE "player"."character_progression" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_progression" TO "game_server";

REVOKE ALL ON TABLE "player"."character_quest_loops" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_quest_loops" TO "game_server";

REVOKE ALL ON TABLE "player"."character_quests" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_quests" TO "game_server";

REVOKE ALL ON TABLE "player"."character_resources" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_resources" TO "game_server";

REVOKE ALL ON TABLE "player"."character_runes" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_runes" TO "game_server";

REVOKE ALL ON TABLE "player"."character_shop_limits" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_shop_limits" TO "game_server";

REVOKE ALL ON TABLE "player"."character_skills" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_skills" TO "game_server";

REVOKE ALL ON TABLE "player"."character_stat_features" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_stat_features" TO "game_server";

REVOKE ALL ON TABLE "player"."character_titles" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_titles" TO "game_server";

REVOKE ALL ON TABLE "player"."character_wallet" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_wallet" TO "game_server";

REVOKE ALL ON TABLE "player"."characters" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."characters" TO "game_server";

REVOKE ALL ON TABLE "player"."chat_logs" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."chat_logs" TO "game_server";

REVOKE ALL ON TABLE "player"."currency_ledger" FROM "game_server";

GRANT SELECT ON TABLE "player"."currency_ledger" TO "game_server";

REVOKE ALL ON TABLE "player"."friend_requests" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."friend_requests" TO "game_server";

REVOKE ALL ON TABLE "player"."friends" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."friends" TO "game_server";

REVOKE ALL ON TABLE "player"."game_data_templates" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."game_data_templates" TO "game_server";

REVOKE ALL ON TABLE "player"."guild_applications" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."guild_applications" TO "game_server";

REVOKE ALL ON TABLE "player"."guild_logs" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."guild_logs" TO "game_server";

REVOKE ALL ON TABLE "player"."guild_members" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."guild_members" TO "game_server";

REVOKE ALL ON TABLE "player"."guild_skills" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."guild_skills" TO "game_server";

REVOKE ALL ON TABLE "player"."guild_warehouse" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."guild_warehouse" TO "game_server";

REVOKE ALL ON TABLE "player"."guilds" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."guilds" TO "game_server";

REVOKE ALL ON TABLE "player"."item_ledger" FROM "game_server";

GRANT SELECT ON TABLE "player"."item_ledger" TO "game_server";

REVOKE ALL ON TABLE "player"."item_souls" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."item_souls" TO "game_server";

REVOKE ALL ON TABLE "player"."mail_attachments" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."mail_attachments" TO "game_server";

REVOKE ALL ON TABLE "player"."mails" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."mails" TO "game_server";

REVOKE ALL ON TABLE "player"."marriage_audit_log" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."marriage_audit_log" TO "game_server";

REVOKE ALL ON TABLE "player"."marriages" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."marriages" TO "game_server";

REVOKE ALL ON TABLE "player"."npcs" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."npcs" TO "game_server";

REVOKE ALL ON TABLE "player"."pet_arena_battles" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."pet_arena_battles" TO "game_server";

REVOKE ALL ON TABLE "player"."pet_arena_rankings" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."pet_arena_rankings" TO "game_server";

REVOKE ALL ON TABLE "player"."pet_arena_rewards" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."pet_arena_rewards" TO "game_server";

REVOKE ALL ON TABLE "player"."pet_skills" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."pet_skills" TO "game_server";

REVOKE ALL ON TABLE "player"."pet_stat_features" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."pet_stat_features" TO "game_server";

REVOKE ALL ON TABLE "player"."quest_history" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."quest_history" TO "game_server";

REVOKE ALL ON TABLE "player"."scene_items" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."scene_items" TO "game_server";

REVOKE ALL ON TABLE "player"."schedule_boss_state" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."schedule_boss_state" TO "game_server";

REVOKE ALL ON TABLE "player"."shop_purchases" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."shop_purchases" TO "game_server";

REVOKE ALL ON TABLE "player"."trade_items" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."trade_items" TO "game_server";

REVOKE ALL ON TABLE "player"."trade_logs" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."trade_logs" TO "game_server";

REVOKE ALL ON TABLE "player"."trade_sessions" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."trade_sessions" TO "game_server";

REVOKE ALL ON TABLE "public"."accounts" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."accounts" TO "game_server";

REVOKE ALL ON TABLE "public"."game_tuning" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."game_tuning" TO "game_server";

REVOKE ALL ON TABLE "public"."gateway_config" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."gateway_config" TO "game_server";

REVOKE ALL ON TABLE "public"."giftcode_campaigns" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."giftcode_campaigns" TO "game_server";

REVOKE ALL ON TABLE "public"."giftcode_codes" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."giftcode_codes" TO "game_server";

REVOKE ALL ON TABLE "public"."giftcode_redemptions" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."giftcode_redemptions" TO "game_server";

REVOKE ALL ON TABLE "public"."giftcode_rewards" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."giftcode_rewards" TO "game_server";

REVOKE ALL ON TABLE "public"."gm_settings" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."gm_settings" TO "game_server";

REVOKE ALL ON TABLE "public"."login_history" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."login_history" TO "game_server";

REVOKE ALL ON TABLE "public"."server_settings" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."server_settings" TO "game_server";

REVOKE ALL ON TABLE "public"."sessions" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."sessions" TO "game_server";

REVOKE ALL ON TABLE "shop"."vip_shop_character_override" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "shop"."vip_shop_character_override" TO "game_server";

REVOKE ALL ON TABLE "shop"."vip_shop_character_purchase" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "shop"."vip_shop_character_purchase" TO "game_server";

REVOKE ALL ON TABLE "shop"."vip_shop_refresh_counter" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "shop"."vip_shop_refresh_counter" TO "game_server";

REVOKE ALL ON TABLE "shop"."vip_shop_rotation" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "shop"."vip_shop_rotation" TO "game_server";

REVOKE ALL ON TABLE "player"."characters_full" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."characters_full" TO "game_server";

REVOKE ALL ON TABLE "public"."vw_item_source" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."vw_item_source" TO "game_server";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "data" REVOKE ALL ON FUNCTIONS FROM PUBLIC;

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "data" GRANT EXECUTE ON FUNCTIONS TO "game_server";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "data" GRANT SELECT ON TABLES TO "game_server";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "player" GRANT SELECT, USAGE ON SEQUENCES TO "game_server";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "player" REVOKE ALL ON FUNCTIONS FROM PUBLIC;

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "player" GRANT EXECUTE ON FUNCTIONS TO "game_server";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT EXECUTE ON FUNCTIONS TO "game_server";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "shop" GRANT SELECT, USAGE ON SEQUENCES TO "game_server";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "shop" REVOKE ALL ON FUNCTIONS FROM PUBLIC;

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "shop" GRANT EXECUTE ON FUNCTIONS TO "game_server";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "shop" GRANT DELETE, INSERT, SELECT, UPDATE ON TABLES TO "game_server";
