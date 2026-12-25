SET local check_function_bodies = off;

CREATE UNLOGGED TABLE "player"."character_snapshots" (
  "id"           bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "character_id" bigint                   NOT NULL,
  "kind"         text                     NOT NULL,
  "taken_at"     timestamp with time zone NOT NULL DEFAULT clock_timestamp(),
  "fingerprint"  text                     NOT NULL,
  "data"         jsonb                    NOT NULL,
  CONSTRAINT "character_snapshots_kind_check" CHECK ((kind = ANY (ARRAY['scheduled'::text, 'sign_in'::text, 'before_restore'::text]))),
  CONSTRAINT "character_snapshots_pkey" PRIMARY KEY (id)
);

ALTER TABLE "player"."character_snapshots"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."backup_status" (
  "id"                boolean                  NOT NULL DEFAULT true,
  "checked_at"        timestamp with time zone NOT NULL DEFAULT now(),
  "last_ok_at"        timestamp with time zone,
  "last_full_copy_at" timestamp with time zone,
  "bytes"             bigint                   NOT NULL DEFAULT 0,
  "last_error"        text,
  "last_error_at"     timestamp with time zone,
  CONSTRAINT "backup_status_id_check" CHECK (id),
  CONSTRAINT "backup_status_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."backup_status"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."backup_status" FROM "anon", "authenticated";

CREATE OR REPLACE FUNCTION player.assets_given_away (
  p_character_id bigint,
  p_since        timestamp with time zone
)
  RETURNS TABLE (
    kind        text,
    template_id integer,
    item_id     bigint,
    amount      bigint
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
    select 'item', "l"."template_id", "l"."item_id",
           sum(case when "l"."action" = 'transfer' then coalesce("l"."new_count", 1) else coalesce("l"."old_count", 1) - coalesce("l"."new_count", 0) end)
    from "player"."item_ledger" "l"
    where "l"."from_character_id" = "p_character_id" and "l"."created_at" > "p_since" - interval '5 seconds'
      and ("l"."action" = 'transfer'
           or ("l"."reason" = 'rpc:contribMaterial' and coalesce("l"."old_count", 1) > coalesce("l"."new_count", 0)))
    group by "l"."template_id", "l"."item_id"
    union all
    select "l"."currency", null, null, -sum("l"."delta")
    from "player"."currency_ledger" "l"
    where "l"."character_id" = "p_character_id" and "l"."created_at" > "p_since" - interval '5 seconds'
      and "l"."delta" < 0 and "l"."currency" in ('money', 'money_bind', 'gold', 'gold_bind')
      and "l"."reason" in ('trade', 'rpc:contribMoney')
    group by "l"."currency"
$function$;

CREATE OR REPLACE FUNCTION player.character_table_kinds()
  RETURNS TABLE (
    table_name text,
    kept       boolean,
    note       text
  )
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO ''
  AS $function$
    values
        ('achievement_counts', true, ''),
        ('character_achievements', true, ''),
        ('character_activity_states', true, 'without the mentor row, which two players share'),
        ('character_attributes', true, ''),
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

CREATE OR REPLACE FUNCTION player.compare_character_snapshot (
  p_snapshot_id  bigint,
  p_character_id bigint
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
    with "s" as (
        select * from "player"."character_snapshots" where "id" = "p_snapshot_id" and "character_id" = "p_character_id"
    ), "then_items" as (
        select ("r"."item" ->> 'id')::bigint as "id", ("r"."item" ->> 'template_id')::integer as "template_id", ("r"."item" ->> 'item_type')::integer as "item_type",
               coalesce(("r"."item" ->> 'stack_count')::integer, 1) as "n", "r"."held_back"
        from "s", "player"."snapshot_items_to_return"("s"."id") "r"
    ), "now_items" as (
        select "id", "template_id", "item_type", coalesce("stack_count", 1) as "n" from "player"."character_items" where "character_id" = "p_character_id"
    ), "items" as (
        select coalesce("a"."id", "b"."id") as "id", coalesce("a"."template_id", "b"."template_id") as "template_id", coalesce("a"."item_type", "b"."item_type") as "item_type",
               coalesce("a"."n", 0) as "then", coalesce("b"."n", 0) as "now", coalesce("a"."held_back", 0) as "held_back"
        from "then_items" "a" full join "now_items" "b" on "a"."id" = "b"."id"
    ), "then_pets" as (
        select ("p"."value" ->> 'id')::bigint as "id", "p"."value" ->> 'name' as "name", ("p"."value" ->> 'level')::integer as "level"
        from "s", jsonb_array_elements("s"."data" -> 'character_pets') "p"
    ), "pets" as (
        select coalesce("a"."id", "b"."id") as "id", coalesce("a"."name", "b"."name") as "name", "a"."level" as "then", "b"."level" as "now"
        from "then_pets" "a" full join (select "id", "name", "level" from "player"."character_pets" where "character_id" = "p_character_id") "b" on "a"."id" = "b"."id"
    )
    select jsonb_build_object(
        'takenAt', "s"."taken_at",
        'items', (select coalesce(jsonb_agg(to_jsonb("i") order by "i"."template_id", "i"."id"), '[]') from "items" "i" where "i"."then" <> "i"."now" or "i"."held_back" > 0),
        'pets', (select coalesce(jsonb_agg(to_jsonb("p") order by "p"."id"), '[]') from "pets" "p" where "p"."then" is distinct from "p"."now"),
        'level', jsonb_build_object('then', "s"."data" #> '{character_progression,0,level}',
            'now', (select "level" from "player"."character_progression" where "character_id" = "p_character_id")),
        'wallet', (select jsonb_agg(jsonb_build_object('currency', "k"."name",
                'then', coalesce(("s"."data" #>> array['character_wallet', '0', "k"."name"])::bigint, 0),
                'now', coalesce((select (to_jsonb("w") ->> "k"."name")::bigint from "player"."character_wallet" "w" where "w"."character_id" = "p_character_id"), 0),
                'heldBack', coalesce((select sum("g"."amount") from "player"."assets_given_away"("p_character_id", "s"."taken_at") "g" where "g"."kind" = "k"."name"), 0)))
            from unnest(array['money', 'money_bind', 'gold', 'gold_bind', 'honor']) as "k"("name")))
    from "s"
$function$;

CREATE OR REPLACE FUNCTION player.purge_character_snapshots (
  p_days integer
)
  RETURNS bigint
  LANGUAGE sql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
    with "gone" as (
        delete from "player"."character_snapshots"
        where "taken_at" < (date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') - make_interval(days => greatest("p_days", 1) - 1)) at time zone 'Asia/Ho_Chi_Minh'
        returning 1
    )
    select count(*) from "gone"
$function$;

CREATE OR REPLACE FUNCTION player.put_snapshot_rows (
  p_table       text,
  p_rows        jsonb,
  p_on_conflict text  DEFAULT ''::text
)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_columns text;
begin
    if jsonb_array_length(coalesce("p_rows", '[]')) = 0 then
        return;
    end if;
    select string_agg(quote_ident("a"."attname"), ', ' order by "a"."attnum") into v_columns
    from "pg_catalog"."pg_attribute" "a"
    where "a"."attrelid" = format('"player".%I', "p_table")::regclass and "a"."attnum" > 0 and not "a"."attisdropped"
      and "a"."attgenerated" = '' and "p_rows" -> 0 ? "a"."attname"::text;
    execute format('insert into "player".%1$I (%2$s) overriding system value select %2$s from jsonb_populate_recordset(null::"player".%1$I, $1) %3$s', "p_table", v_columns, "p_on_conflict")
    using "p_rows";
end;
$function$;

CREATE OR REPLACE FUNCTION player.restore_character_snapshot (
  p_snapshot_id  bigint,
  p_character_id bigint
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
    v_data jsonb;
    v_since timestamptz;
    v_items jsonb;
    v_pets jsonb;
    v_souls jsonb;
    v_rows jsonb;
    v_table text;
    v_set text;
    v_held bigint;
begin
    perform 1 from "player"."characters" where "id" = "p_character_id" for update;
    select "data", "taken_at" into v_data, v_since from "player"."character_snapshots"
    where "id" = "p_snapshot_id" and "character_id" = "p_character_id";
    if v_data is null then
        raise exception 'this copy does not exist or belongs to another player';
    end if;
    if exists (select 1 from jsonb_array_elements(v_data -> 'character_pets') "p"
        join "player"."character_pets" "o" on "o"."id" = ("p"."value" ->> 'id')::bigint where "o"."character_id" <> "p_character_id") then
        raise exception 'a pet of this copy belongs to another player now';
    end if;

    select coalesce(jsonb_agg("item" || jsonb_build_object('stack_count', coalesce(("item" ->> 'stack_count')::bigint, 1) - "held_back"))
               filter (where "held_back" = 0 or coalesce(("item" ->> 'stack_count')::bigint, 1) > "held_back"), '[]'),
           coalesce(sum("held_back"), 0)
    into v_items, v_held
    from "player"."snapshot_items_to_return"("p_snapshot_id");

    perform "player"."take_character_snapshots"(array["p_character_id"], 'before_restore');
    perform set_config('mcgame.reason', 'snapshot:' || "p_snapshot_id", true);

    delete from "player"."character_items" "t" where "t"."character_id" = "p_character_id"
      and not exists (select 1 from jsonb_array_elements(v_items) "i" where ("i"."value" ->> 'id')::bigint = "t"."id");
    with "parked" as (
        select "id", -1000000 - row_number() over (order by "id") as "slot" from "player"."character_items" where "character_id" = "p_character_id"
    )
    update "player"."character_items" "t" set "slot_index" = "parked"."slot" from "parked" where "t"."id" = "parked"."id";
    select string_agg(format('%1$I = excluded.%1$I', "k"), ', ') into v_set from jsonb_object_keys(v_items -> 0) "k"
    where exists (select 1 from "pg_catalog"."pg_attribute" where "attrelid" = '"player"."character_items"'::regclass and "attname" = "k" and "attnum" > 0);
    perform "player"."put_snapshot_rows"('character_items', v_items, 'on conflict ("id") do update set ' || v_set);

    v_pets := v_data -> 'character_pets';
    delete from "player"."character_pets" "t" where "t"."character_id" = "p_character_id"
      and not exists (select 1 from jsonb_array_elements(v_pets) "p" where ("p"."value" ->> 'id')::bigint = "t"."id");
    select string_agg(format('%1$I = excluded.%1$I', "k"), ', ') into v_set from jsonb_object_keys(v_pets -> 0) "k"
    where exists (select 1 from "pg_catalog"."pg_attribute" where "attrelid" = '"player"."character_pets"'::regclass and "attname" = "k" and "attnum" > 0);
    perform "player"."put_snapshot_rows"('character_pets', v_pets, 'on conflict ("id") do update set ' || v_set);

    v_rows := v_data -> 'character_currencies';
    update "player"."character_currencies" "t" set "amount" = 0 where "t"."character_id" = "p_character_id" and "t"."amount" <> 0
      and not exists (select 1 from jsonb_array_elements(v_rows) "r" where ("r"."value" ->> 'id')::bigint = "t"."id");
    perform "player"."put_snapshot_rows"('character_currencies', v_rows, 'on conflict ("id") do update set "amount" = excluded."amount", "expires_at" = excluded."expires_at"');

    v_rows := v_data #> '{character_wallet,0}';
    if v_rows is not null then
        select v_rows || coalesce(jsonb_object_agg("g"."kind", greatest(coalesce((v_rows ->> "g"."kind")::bigint, 0) - "g"."amount", 0)), '{}') into v_rows
        from "player"."assets_given_away"("p_character_id", v_since) "g" where "g"."kind" <> 'item';
        select string_agg(format('%1$I = excluded.%1$I', "k"), ', ') into v_set from jsonb_object_keys(v_rows) "k"
        where exists (select 1 from "pg_catalog"."pg_attribute" where "attrelid" = '"player"."character_wallet"'::regclass and "attname" = "k" and "attnum" > 0);
        perform "player"."put_snapshot_rows"('character_wallet', jsonb_build_array(v_rows), 'on conflict ("character_id") do update set ' || v_set);
    end if;

    select coalesce(jsonb_agg("r"."value"), '[]') into v_souls from jsonb_array_elements(v_data -> 'item_souls') "r"
    where exists (select 1 from "player"."character_items" "i" where "i"."id" = ("r"."value" ->> 'item_id')::bigint and "i"."character_id" = "p_character_id");
    v_data := v_data || jsonb_build_object('item_souls', v_souls);

    for v_table in select "table_name" from "player"."character_table_kinds"()
        where "kept" and "table_name" not in ('character_items', 'character_pets', 'character_currencies', 'character_wallet') and v_data ? "table_name"
    loop
        execute format('delete from "player".%I "t" where %s', v_table, "player"."snapshot_filter"(v_table)) using "p_character_id";
        perform "player"."put_snapshot_rows"(v_table, v_data -> v_table);
    end loop;

    update "player"."characters" "c" set
        "class_id" = "r"."class_id", "gender" = "r"."gender", "dress_info" = "r"."dress_info",
        "vip_type" = "r"."vip_type", "vip_expires_at" = "r"."vip_expires_at"
    from jsonb_populate_record(null::"player"."characters", v_data -> 'characters') "r"
    where "c"."id" = "p_character_id";

    return jsonb_build_object('items', jsonb_array_length(v_items), 'pets', jsonb_array_length(v_pets), 'heldBack', v_held);
end;
$function$;

CREATE OR REPLACE FUNCTION player.restore_deleted_item (
  p_ledger_id    bigint,
  p_character_id bigint
)
  RETURNS bigint
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
    v_snapshot jsonb;
    v_item "player"."character_items";
    v_slot integer;
    v_slots integer;
    v_deleted_id bigint;
begin
    perform pg_advisory_xact_lock(hashtext('restore_item:' || p_character_id));
    select "snapshot", "item_id" into v_snapshot, v_deleted_id from "player"."item_ledger"
    where "id" = p_ledger_id and "action" = 'delete' and "from_character_id" = p_character_id;
    if v_snapshot is null then
        raise exception 'no deleted item in this record';
    end if;
    if exists (select 1 from "player"."item_ledger" where "reason" = 'restore:' || p_ledger_id)
       or exists (select 1 from "player"."item_ledger" where "item_id" = v_deleted_id and "id" > p_ledger_id and "action" = 'create') then
        raise exception 'this item was already restored';
    end if;
    select "bag_slots" into v_slots from "player"."characters_full" where "id" = p_character_id;
    select min("s") into v_slot from generate_series(0, coalesce(v_slots, 30) - 1) as "s"
    where not exists (select 1 from "player"."character_items"
        where "character_id" = p_character_id and "slot_type" = 0 and "slot_index" = "s");
    if v_slot is null then
        raise exception 'the bag is full';
    end if;
    v_item := jsonb_populate_record(null::"player"."character_items", v_snapshot);
    v_item."id" := nextval(pg_get_serial_sequence('player.character_items', 'id'));
    v_item."slot_type" := 0;
    v_item."slot_index" := v_slot;
    perform set_config('mcgame.reason', 'restore:' || p_ledger_id, true);
    insert into "player"."character_items" select v_item.*;
    return v_item."id";
end;
$function$;

CREATE OR REPLACE FUNCTION player.restore_snapshot_item (
  p_snapshot_id  bigint,
  p_character_id bigint,
  p_item_id      bigint
)
  RETURNS bigint
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
    v_item jsonb;
    v_held bigint;
    v_data jsonb;
    v_souls jsonb;
    v_slot integer;
    v_slots integer;
begin
    perform 1 from "player"."characters" where "id" = "p_character_id" for update;
    select "data" into v_data from "player"."character_snapshots" where "id" = "p_snapshot_id" and "character_id" = "p_character_id";
    select "item", "held_back" into v_item, v_held from "player"."snapshot_items_to_return"("p_snapshot_id") where ("item" ->> 'id')::bigint = "p_item_id";
    if v_data is null or v_item is null then
        raise exception 'this item is not in the copy';
    end if;
    if v_held > 0 then
        raise exception 'this item was given to another player or to the guild';
    end if;
    if exists (select 1 from "player"."character_items" where "id" = "p_item_id") then
        raise exception 'the player still has this item';
    end if;
    if exists (select 1 from "player"."item_ledger" "d" join "player"."item_ledger" "r" on "r"."reason" = 'restore:' || "d"."id" and "r"."reason" like 'restore:%'
        where "d"."item_id" = "p_item_id" and "d"."action" = 'delete') then
        raise exception 'this item was already restored';
    end if;
    select "bag_slots" into v_slots from "player"."character_resources" where "character_id" = "p_character_id";
    select min("s") into v_slot from generate_series(0, coalesce(v_slots, 30) - 1) as "s"
    where not exists (select 1 from "player"."character_items" where "character_id" = "p_character_id" and "slot_type" = 0 and "slot_index" = "s");
    if v_slot is null then
        raise exception 'the bag is full';
    end if;
    perform set_config('mcgame.reason', 'snapshot:' || "p_snapshot_id", true);
    perform "player"."put_snapshot_rows"('character_items', jsonb_build_array(v_item || jsonb_build_object('slot_type', 0, 'slot_index', v_slot)));
    select jsonb_agg("r"."value") into v_souls from jsonb_array_elements(v_data -> 'item_souls') "r" where ("r"."value" ->> 'item_id')::bigint = "p_item_id";
    perform "player"."put_snapshot_rows"('item_souls', v_souls);
    return "p_item_id";
end;
$function$;

CREATE OR REPLACE FUNCTION player.snapshot_filter (
  p_table text
)
  RETURNS text
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO ''
  AS $function$
    select case
        when "p_table" = 'item_souls' then '"t"."item_id" in (select "i"."id" from "player"."character_items" "i" where "i"."character_id" = $1)'
        when "p_table" in ('pet_buffs', 'pet_skills', 'pet_stat_features') then '"t"."pet_id" in (select "p"."id" from "player"."character_pets" "p" where "p"."character_id" = $1)'
        when "p_table" = 'character_activity_states' then '"t"."character_id" = $1 and "t"."activity" <> ''mentor'''
        else '"t"."character_id" = $1'
    end
$function$;

CREATE OR REPLACE FUNCTION player.snapshot_items_to_return (
  p_snapshot_id bigint
)
  RETURNS TABLE (
    item      jsonb,
    held_back bigint
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
    with "copy" as (
        select "s"."character_id", "s"."taken_at", "i"."value" as "item"
        from "player"."character_snapshots" "s", jsonb_array_elements("s"."data" -> 'character_items') "i"
        where "s"."id" = "p_snapshot_id"
    ), "given" as (
        select "g".* from "player"."character_snapshots" "s", "player"."assets_given_away"("s"."character_id", "s"."taken_at") "g"
        where "s"."id" = "p_snapshot_id" and "g"."kind" = 'item'
    ), "totals" as (
        select "template_id", sum("amount") as "amount" from "given" group by "template_id"
    ), "ordered" as (
        select "c"."item", greatest(coalesce(("c"."item" ->> 'stack_count')::bigint, 1), 1) as "n", coalesce("t"."amount", 0) as "given",
               "o"."character_id" is not null as "elsewhere",
               coalesce(sum(greatest(coalesce(("c"."item" ->> 'stack_count')::bigint, 1), 1)) over (
                   partition by "c"."item" ->> 'template_id'
                   order by ("o"."character_id" is not null or "g"."item_id" is not null) desc, "c"."item" ->> 'id'
                   rows between unbounded preceding and 1 preceding), 0) as "before"
        from "copy" "c"
        left join "totals" "t" on "t"."template_id" = ("c"."item" ->> 'template_id')::integer
        left join "given" "g" on "g"."item_id" = ("c"."item" ->> 'id')::bigint
        left join "player"."character_items" "o" on "o"."id" = ("c"."item" ->> 'id')::bigint and "o"."character_id" <> "c"."character_id"
    )
    select "item", case when "elsewhere" then "n" else least("n", greatest("given" - "before", 0)) end from "ordered"
$function$;

CREATE OR REPLACE FUNCTION player.snapshot_summary()
  RETURNS TABLE (
    copies     bigint,
    characters bigint,
    bytes      bigint,
    oldest_at  timestamp with time zone,
    newest_at  timestamp with time zone
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
    select count(*), count(distinct "character_id"), pg_total_relation_size('"player"."character_snapshots"'), min("taken_at"), max("taken_at")
    from "player"."character_snapshots"
$function$;

CREATE OR REPLACE FUNCTION player.take_character_snapshots (
  p_character_ids bigint[],
  p_kind          text,
  p_not_within    interval DEFAULT '00:00:00'::interval
)
  RETURNS integer
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
    v_query text;
    v_id bigint;
    v_at timestamptz;
    v_data jsonb;
    v_print text;
    v_taken integer := 0;
begin
    select 'select jsonb_build_object(''characters'', (select jsonb_build_object(''name'', "c"."name", ''class_id'', "c"."class_id", ''gender'', "c"."gender", ''dress_info'', "c"."dress_info", ''vip_type'', "c"."vip_type", ''vip_expires_at'', "c"."vip_expires_at") from "player"."characters" "c" where "c"."id" = $1)) || jsonb_object_agg("k", "v") from (values '
        || string_agg(format('(%L, (select coalesce(jsonb_agg(to_jsonb("t") order by to_jsonb("t")::text), ''[]'') from "player".%I "t" where %s))', "table_name", "table_name", "player"."snapshot_filter"("table_name")), ', ')
        || ') as "x"("k", "v")'
    into v_query
    from "player"."character_table_kinds"() where "kept";

    foreach v_id in array "p_character_ids" loop
        continue when "p_not_within" > interval '0' and exists (
            select 1 from "player"."character_snapshots" where "character_id" = v_id and "taken_at" > clock_timestamp() - "p_not_within");
        continue when not exists (select 1 from "player"."characters" where "id" = v_id);
        v_at := clock_timestamp();
        execute v_query into v_data using v_id;
        v_print := md5(v_data::text);
        continue when "p_kind" <> 'before_restore' and v_print = (
            select "fingerprint" from "player"."character_snapshots" where "character_id" = v_id order by "taken_at" desc limit 1);
        insert into "player"."character_snapshots" ("character_id", "kind", "taken_at", "fingerprint", "data")
        values (v_id, "p_kind", v_at, v_print, v_data);
        v_taken := v_taken + 1;
    end loop;
    return v_taken;
end;
$function$;

CREATE OR REPLACE FUNCTION public.record_backup_status (
  p_ok           boolean,
  p_full_copy_at timestamp with time zone,
  p_bytes        bigint,
  p_error        text
)
  RETURNS void
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    insert into "public"."backup_status" as "b" ("last_ok_at", "last_full_copy_at", "bytes", "last_error", "last_error_at")
    values (case when "p_ok" then now() end, "p_full_copy_at", "p_bytes", "p_error", case when "p_error" is not null then now() end)
    on conflict ("id") do update set
        "checked_at" = now(),
        "last_ok_at" = coalesce(excluded."last_ok_at", "b"."last_ok_at"),
        "last_full_copy_at" = coalesce(excluded."last_full_copy_at", "b"."last_full_copy_at"),
        "bytes" = excluded."bytes",
        "last_error" = coalesce(excluded."last_error", "b"."last_error"),
        "last_error_at" = coalesce(excluded."last_error_at", "b"."last_error_at")
$function$;

REVOKE ALL ON FUNCTION "public"."record_backup_status"(boolean, timestamp WITH time zone, bigint, text) FROM PUBLIC, "anon", "authenticated", "service_role";

ALTER TABLE "player"."character_snapshots"
  ADD CONSTRAINT "character_snapshots_character_id_fkey" FOREIGN KEY (character_id) REFERENCES player.characters(id) ON DELETE CASCADE;

CREATE INDEX idx_character_snapshots_character ON player.character_snapshots USING btree (character_id, taken_at DESC);

CREATE INDEX idx_character_snapshots_taken ON player.character_snapshots USING btree (taken_at);

REVOKE ALL ON FUNCTION "player"."assets_given_away"(bigint, timestamp WITH time zone) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."assets_given_away"(bigint, timestamp WITH time zone) TO "game_server";

REVOKE ALL ON FUNCTION "player"."assets_given_away"(bigint, timestamp WITH time zone) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."assets_given_away"(bigint, timestamp WITH time zone) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."character_table_kinds"() TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."character_table_kinds"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."character_table_kinds"() TO "postgres";

REVOKE ALL ON FUNCTION "player"."compare_character_snapshot"(bigint, bigint) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."compare_character_snapshot"(bigint, bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."compare_character_snapshot"(bigint, bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."compare_character_snapshot"(bigint, bigint) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."compare_character_snapshot"(bigint, bigint) TO "service_role";

REVOKE ALL ON FUNCTION "player"."purge_character_snapshots"(integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."purge_character_snapshots"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."purge_character_snapshots"(integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."purge_character_snapshots"(integer) TO "postgres";

REVOKE ALL ON FUNCTION "player"."put_snapshot_rows"(text, jsonb, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."put_snapshot_rows"(text, jsonb, text) TO "game_server";

REVOKE ALL ON FUNCTION "player"."put_snapshot_rows"(text, jsonb, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."put_snapshot_rows"(text, jsonb, text) TO "postgres";

REVOKE ALL ON FUNCTION "player"."restore_character_snapshot"(bigint, bigint) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."restore_character_snapshot"(bigint, bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."restore_character_snapshot"(bigint, bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."restore_character_snapshot"(bigint, bigint) TO "postgres";

REVOKE ALL ON FUNCTION "player"."restore_snapshot_item"(bigint, bigint, bigint) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."restore_snapshot_item"(bigint, bigint, bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."restore_snapshot_item"(bigint, bigint, bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."restore_snapshot_item"(bigint, bigint, bigint) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."snapshot_filter"(text) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."snapshot_filter"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."snapshot_filter"(text) TO "postgres";

REVOKE ALL ON FUNCTION "player"."snapshot_items_to_return"(bigint) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."snapshot_items_to_return"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."snapshot_items_to_return"(bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."snapshot_items_to_return"(bigint) TO "postgres";

REVOKE ALL ON FUNCTION "player"."snapshot_summary"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."snapshot_summary"() TO "game_server";

REVOKE ALL ON FUNCTION "player"."snapshot_summary"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."snapshot_summary"() TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."snapshot_summary"() TO "service_role";

REVOKE ALL ON FUNCTION "player"."take_character_snapshots"(bigint[], text, interval) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."take_character_snapshots"(bigint[], text, interval) TO "game_server";

REVOKE ALL ON FUNCTION "player"."take_character_snapshots"(bigint[], text, interval) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."take_character_snapshots"(bigint[], text, interval) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."record_backup_status"(boolean, timestamp WITH time zone, bigint, text) TO "game_server";

REVOKE ALL ON FUNCTION "public"."record_backup_status"(boolean, timestamp WITH time zone, bigint, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."record_backup_status"(boolean, timestamp WITH time zone, bigint, text) TO "postgres";

GRANT SELECT, USAGE ON SEQUENCE "player"."character_snapshots_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."character_snapshots_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "player"."character_snapshots_id_seq" TO "postgres";

GRANT DELETE, INSERT, SELECT ON TABLE "player"."character_snapshots" TO "game_server";

GRANT SELECT ON TABLE "player"."character_snapshots" TO "service_role";

REVOKE ALL ON TABLE "public"."backup_status" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."backup_status" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."backup_status" TO "service_role";
