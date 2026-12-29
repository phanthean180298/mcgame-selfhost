SET local check_function_bodies = off;

ALTER TABLE "public"."game_data_history"
  DROP CONSTRAINT "game_data_history_subject_check";

CREATE OR REPLACE FUNCTION public.game_data_state (
  p_subject text,
  p_record  integer
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select case p_subject
        when 'bag' then coalesce((
            select jsonb_agg(to_jsonb("b") - 'id' - 'item_id' order by "b"."id")
            from "data"."bag_contents" as "b" where "b"."item_id" = p_record), '[]'::jsonb)
        when 'slot' then (
            select jsonb_build_object('money', "money", 'gold', "gold", 'point', "point", 'p_type1', "p_type1", 'p_num1', "p_num1",
                'p_type2', "p_type2", 'p_num2', "p_num2", 'gt', "gt", 'st', "st", 'closed', "closed")
            from "data"."data_tbl_shop_slot" where "id" = p_record)
        when 'loot' then (
            select coalesce((
                select jsonb_agg(to_jsonb("l") - 'id' - 'cid' order by "l"."id")
                from "data"."data_tbl_creature_loot" as "l" where "l"."cid" = p_record), '[]'::jsonb)
            from "data"."data_tbl_creature" where "id" = p_record)
        when 'boss_loot' then (
            select coalesce((
                select jsonb_agg(to_jsonb("l") - 'id' - 'boss_nid' - 'created_at' order by "l"."id")
                from "data"."data_tbl_boss_loot" as "l" where "l"."boss_nid" = p_record), '[]'::jsonb)
            from "data"."data_tbl_schedule_boss" where "nid" = p_record)
        when 'item' then (
            select jsonb_build_object('name', "name", 'description', "description", 'info', "info", 'price', "price", 'stack_max', "stack_max",
                'bind_type', "bind_type", 'tradable', "tradable", 'req_level', "req_level")
            from "data"."data_tbl_item_template" where "id" = p_record)
        when 'gear' then (
            select jsonb_build_object('name', "name", 'description', "description", 'price', "price",
                'bind_type', "bind_type", 'tradable', "tradable", 'req_level', "req_level")
            from "data"."data_tbl_equipt_template" where "id" = p_record)
        when 'gathering' then "public"."gathering_state"(p_record)
    end;
$function$;

CREATE OR REPLACE FUNCTION public.gathering_state (
  p_record integer
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select jsonb_build_object(
        'weights', coalesce((select "value" from "public"."game_tuning" where "key" = 'manor_level_weights'), '[7000, 2000, 700, 250, 45, 5]'::jsonb),
        'kits', coalesce((
            select jsonb_object_agg("e"."id"::text, jsonb_build_object(
                'level', "e"."req_level", 'seconds', "e"."pro_time", 'rate', "e"."succ_rate",
                'price', (select max("s"."money") from "data"."data_tbl_shop_slot" as "s" where "s"."type" = 19 and "s"."item_id" = "e"."id")))
            from "data"."data_tbl_equipt_template" as "e" where "e"."type" = 1202), '{}'::jsonb))
    where p_record = 1;
$function$;

REVOKE ALL ON FUNCTION "public"."gathering_state"(integer) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.gathering_state_fits (
  p_before jsonb,
  p_state  jsonb
)
  RETURNS boolean
  LANGUAGE plpgsql
  STABLE
  SET search_path TO ''
  AS $function$
begin
    if jsonb_typeof(p_state -> 'weights') is distinct from 'array' or jsonb_typeof(p_state -> 'kits') is distinct from 'object'
        or (select count(*) from jsonb_object_keys(p_state)) <> 2 or jsonb_array_length(p_state -> 'weights') <> 6 then
        return false;
    end if;
    if exists (select 1 from jsonb_array_elements(p_state -> 'weights') as "w" where jsonb_typeof("w") <> 'number') then
        return false;
    end if;
    if (select sum("w"::numeric) <> 10000 or min("w"::numeric) < 0 or bool_or(mod("w"::numeric, 1) <> 0) from jsonb_array_elements_text(p_state -> 'weights') as "w") then
        return false;
    end if;
    if (select array_agg("k" order by "k") from jsonb_object_keys(p_state -> 'kits') as "k")
        is distinct from (select array_agg("k" order by "k") from jsonb_object_keys(p_before -> 'kits') as "k") then
        return false;
    end if;
    return not exists (
        select 1 from jsonb_each(p_state -> 'kits') as "kit",
            lateral (values ('level', 1, 200), ('seconds', 5, 300), ('rate', 1, 100), ('price', 0, 1000000000)) as "r" ("name", "low", "high")
        where jsonb_typeof("kit"."value" -> "r"."name") is distinct from 'number'
            or not ("kit"."value" ->> "r"."name")::numeric between "r"."low" and "r"."high"
            or mod(("kit"."value" ->> "r"."name")::numeric, 1) <> 0);
end;
$function$;

REVOKE ALL ON FUNCTION "public"."gathering_state_fits"(jsonb, jsonb) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.save_game_data (
  p_subject text,
  p_record  integer,
  p_state   jsonb,
  p_version bigint,
  p_actor   text,
  p_reason  text,
  p_undo_of bigint  DEFAULT NULL::bigint
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_before jsonb;
    v_after jsonb;
    v_problem text;
    v_id bigint;
begin
    perform pg_advisory_xact_lock(hashtextextended('game_data:' || p_subject || ':' || p_record, 0));
    v_before := "public"."game_data_state"(p_subject, p_record);
    if v_before is null then
        return jsonb_build_object('status', 'unknown_record');
    end if;
    if p_version is distinct from coalesce((select max("id") from "public"."game_data_history" where "subject" = p_subject and "record_id" = p_record), 0) then
        return jsonb_build_object('status', 'stale');
    end if;
    if p_subject = 'bag' then
        v_problem := "public"."bag_rows_problem"(p_record, p_state);
        if v_problem is not null then
            return jsonb_build_object('status', v_problem);
        end if;
    elsif p_subject in ('loot', 'boss_loot') then
        v_problem := "public"."loot_rows_problem"(p_state);
        if v_problem is not null then
            return jsonb_build_object('status', v_problem);
        end if;
    elsif p_subject = 'gathering' then
        if not "public"."gathering_state_fits"(v_before, p_state) then
            return jsonb_build_object('status', 'invalid');
        end if;
    elsif p_subject = 'slot' then
        if exists (select 1 from jsonb_object_keys(p_state) as "k" where not v_before ? "k") then
            return jsonb_build_object('status', 'invalid');
        end if;
        p_state := v_before || p_state;
        if exists (
            select 1 from unnest(array['money', 'gold', 'point', 'p_num1', 'p_num2', 'p_type1', 'p_type2']) as "k"
            where (p_state ->> "k")::numeric not between 0 and 1000000000000 or mod((p_state ->> "k")::numeric, 1) <> 0 or p_state ->> "k" is null)
            or (p_state ->> 'gt')::numeric not in (0, 1) or (p_state ->> 'st')::numeric not in (-1, 0, 1, 2, 3, 4, 5)
            or p_state ->> 'gt' is null or p_state ->> 'st' is null
            or ((p_state ->> 'gold')::numeric = 0 and exists (select 1 from "data"."data_tbl_shop_slot" where "id" = p_record and "sid" = 99)) then
            return jsonb_build_object('status', 'invalid');
        end if;
    else
        if exists (select 1 from jsonb_object_keys(p_state) as "k" where not v_before ? "k") then
            return jsonb_build_object('status', 'invalid');
        end if;
        p_state := v_before || p_state;
        if btrim(coalesce(p_state ->> 'name', '')) = '' or length(p_state ->> 'name') > 120 or length(coalesce(p_state ->> 'description', '')) > 2000
            or not (p_state ->> 'price')::numeric between 0 and 1000000000
            or not (p_state ->> 'req_level')::numeric between 0 and 200
            or not coalesce((p_state ->> 'stack_max')::numeric, 1) between 1 and 999999
            or not (p_state ->> 'tradable')::numeric between 0 and 1 or not (p_state ->> 'bind_type')::numeric between 0 and 9 then
            return jsonb_build_object('status', 'invalid');
        end if;
    end if;
    perform "public"."write_game_data"(p_subject, p_record, p_state);
    v_after := "public"."game_data_state"(p_subject, p_record);
    if v_after = v_before then
        return jsonb_build_object('status', 'unchanged');
    end if;
    insert into "public"."game_data_history" ("subject", "record_id", "before", "after", "actor", "reason", "undo_of")
    values (p_subject, p_record, v_before, v_after, p_actor, coalesce(p_reason, ''), p_undo_of) returning "id" into v_id;
    return jsonb_build_object('status', 'saved', 'version', v_id);
exception
    when check_violation or not_null_violation or numeric_value_out_of_range or invalid_text_representation then
        return jsonb_build_object('status', 'invalid');
end;
$function$;

CREATE OR REPLACE FUNCTION public.write_game_data (
  p_subject text,
  p_record  integer,
  p_state   jsonb
)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
    if p_subject = 'bag' then
        delete from "data"."bag_contents" where "item_id" = p_record;
        insert into "data"."bag_contents" ("item_id", "award_id", "type", "count", "rate", "quality", "pre_name_type", "payload")
        select p_record, "r"."award_id", "r"."type", "r"."count", "r"."rate", coalesce("r"."quality", 0), coalesce("r"."pre_name_type", 0), coalesce("r"."payload", '{}'::jsonb)
        from rows from (jsonb_to_recordset(p_state) as (
            "award_id" integer, "type" smallint, "count" integer, "rate" integer, "quality" numeric, "pre_name_type" smallint, "payload" jsonb
        )) with ordinality as "r" ("award_id", "type", "count", "rate", "quality", "pre_name_type", "payload", "place")
        order by "r"."place";
    elsif p_subject = 'slot' then
        update "data"."data_tbl_shop_slot" set
            "money" = (p_state ->> 'money')::numeric, "gold" = (p_state ->> 'gold')::numeric, "point" = (p_state ->> 'point')::numeric,
            "sale" = (p_state ->> 'gold')::numeric,
            "p_type1" = (p_state ->> 'p_type1')::numeric, "p_num1" = (p_state ->> 'p_num1')::numeric,
            "p_type2" = (p_state ->> 'p_type2')::numeric, "p_num2" = (p_state ->> 'p_num2')::numeric,
            "gt" = (p_state ->> 'gt')::numeric, "st" = (p_state ->> 'st')::numeric, "closed" = (p_state ->> 'closed')::boolean
        where "id" = p_record;
    elsif p_subject = 'loot' then
        lock table "data"."data_tbl_creature_loot" in share row exclusive mode;
        delete from "data"."data_tbl_creature_loot" where "cid" = p_record;
        insert into "data"."data_tbl_creature_loot" ("id", "cid", "type", "item_id", "rate", "quality", "b", "qid", "qty_min", "qty_max")
        select "top"."id" + "r"."place", p_record, "r"."type", "r"."item_id", "r"."rate", "r"."quality", "r"."b", "r"."qid", "r"."qty_min", "r"."qty_max"
        from (select coalesce(max("id"), 0) as "id" from "data"."data_tbl_creature_loot") as "top",
        rows from (jsonb_to_recordset(p_state) as (
            "type" integer, "item_id" integer, "rate" integer, "quality" numeric, "b" integer, "qid" integer, "qty_min" integer, "qty_max" integer
        )) with ordinality as "r" ("type", "item_id", "rate", "quality", "b", "qid", "qty_min", "qty_max", "place");
    elsif p_subject = 'boss_loot' then
        delete from "data"."data_tbl_boss_loot" where "boss_nid" = p_record;
        insert into "data"."data_tbl_boss_loot" ("boss_nid", "type", "item_id", "rate", "quality", "bound", "qid", "qty_min", "qty_max", "tier_filter", "source_filter", "notes", "is_active")
        select p_record, "r"."type", "r"."item_id", "r"."rate", "r"."quality", "r"."bound", "r"."qid", "r"."qty_min", "r"."qty_max",
            "r"."tier_filter", "r"."source_filter", "r"."notes", coalesce("r"."is_active", true)
        from rows from (jsonb_to_recordset(p_state) as (
            "type" integer, "item_id" integer, "rate" integer, "quality" integer, "bound" boolean, "qid" integer, "qty_min" integer, "qty_max" integer,
            "tier_filter" text, "source_filter" text, "notes" text, "is_active" boolean
        )) with ordinality as "r" ("type", "item_id", "rate", "quality", "bound", "qid", "qty_min", "qty_max", "tier_filter", "source_filter", "notes", "is_active", "place")
        order by "r"."place";
    elsif p_subject = 'gathering' then
        perform "public"."write_gathering"(p_state);
    elsif p_subject = 'item' then
        update "data"."data_tbl_item_template" set
            "name" = p_state ->> 'name', "description" = p_state ->> 'description', "info" = p_state ->> 'info',
            "price" = (p_state ->> 'price')::bigint, "stack_max" = (p_state ->> 'stack_max')::integer,
            "bind_type" = (p_state ->> 'bind_type')::integer, "tradable" = (p_state ->> 'tradable')::integer, "req_level" = (p_state ->> 'req_level')::integer
        where "id" = p_record;
    else
        update "data"."data_tbl_equipt_template" set
            "name" = p_state ->> 'name', "description" = p_state ->> 'description', "price" = (p_state ->> 'price')::bigint,
            "bind_type" = (p_state ->> 'bind_type')::integer, "tradable" = (p_state ->> 'tradable')::integer, "req_level" = (p_state ->> 'req_level')::integer
        where "id" = p_record;
    end if;
end;
$function$;

CREATE OR REPLACE FUNCTION public.write_gathering (
  p_state jsonb
)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
    insert into "public"."game_tuning" ("key", "value", "category", "description")
    values ('manor_level_weights', p_state -> 'weights', 'rates', 'Weights of material levels 1 to 6 in a manor harvest, 10000 in all. Edited on the page of gathering')
    on conflict ("key") do update set "value" = excluded."value";
    update "data"."data_tbl_equipt_template" as "e" set
        "req_level" = ("kit"."value" ->> 'level')::numeric, "pro_time" = ("kit"."value" ->> 'seconds')::numeric, "succ_rate" = ("kit"."value" ->> 'rate')::numeric
    from jsonb_each(p_state -> 'kits') as "kit" where "e"."id" = "kit"."key"::integer and "e"."type" = 1202;
    update "data"."data_tbl_shop_slot" as "s" set "money" = ("kit"."value" ->> 'price')::numeric
    from jsonb_each(p_state -> 'kits') as "kit" where "s"."type" = 19 and "s"."item_id" = "kit"."key"::integer;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."write_gathering"(jsonb) FROM PUBLIC, "anon", "authenticated";

ALTER TABLE "public"."game_data_history"
  ADD CONSTRAINT "game_data_history_subject_check"
    CHECK ((subject = ANY (ARRAY['bag'::text, 'item'::text, 'gear'::text, 'slot'::text, 'loot'::text, 'boss_loot'::text, 'gathering'::text])));

GRANT EXECUTE ON FUNCTION "public"."gathering_state"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "public"."gathering_state"(integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."gathering_state"(integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."gathering_state"(integer) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."gathering_state_fits"(jsonb, jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "public"."gathering_state_fits"(jsonb, jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."gathering_state_fits"(jsonb, jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."gathering_state_fits"(jsonb, jsonb) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."write_gathering"(jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "public"."write_gathering"(jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."write_gathering"(jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."write_gathering"(jsonb) TO "service_role";
