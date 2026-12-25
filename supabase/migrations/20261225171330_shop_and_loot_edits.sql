SET local check_function_bodies = off;

ALTER TABLE "public"."game_data_history"
  DROP CONSTRAINT "game_data_history_subject_check";

ALTER TABLE "data"."data_tbl_shop_slot"
  ADD COLUMN "closed" boolean NOT NULL DEFAULT false;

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
    end;
$function$;

CREATE OR REPLACE FUNCTION public.item_usage (
  p_type integer,
  p_item integer
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select jsonb_build_object(
        'held', (select coalesce(sum("stack_count"), 0) from "player"."character_items" where ("item_type" = 2) = (p_type = 19) and "template_id" = p_item),
        'owners', (select count(distinct "character_id") from "player"."character_items" where ("item_type" = 2) = (p_type = 19) and "template_id" = p_item),
        'shops', (select count(distinct "sid") from "data"."data_tbl_shop_slot" where "type" = p_type and "item_id" = p_item),
        'cheapest_silver', (select min("money") from "data"."data_tbl_shop_slot" where "type" = p_type and "item_id" = p_item and "money" > 0 and "gold" = 0 and "p_type1" = 0),
        'quests', (select count(distinct "qid") from "data"."data_tbl_quest_award" where "type" = p_type and "item_id" = p_item),
        'monsters', (select count(distinct "cid") from "data"."data_tbl_creature_loot" where "type" in (p_type, case p_type when 29 then 0 end) and "item_id" = p_item),
        'bags', (select count(distinct "item_id") from "data"."bag_contents" where "type" = p_type and "award_id" = p_item),
        'rule', (select "note" from "data"."item_rules" where p_type = 29 and "item_id" = p_item),
        'rows', (select count(*) from "data"."bag_contents" where p_type = 29 and "item_id" = p_item)
    );
$function$;

CREATE OR REPLACE FUNCTION public.loot_rows_problem (
  p_rows jsonb
)
  RETURNS text
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    with "r" as (
        select * from jsonb_to_recordset(p_rows) as "x" ("type" integer, "item_id" integer, "rate" integer, "quality" numeric, "qid" integer, "qty_min" integer, "qty_max" integer)
    )
    select case
        when (select count(*) from "r") > 200 then 'too_many_drops'
        when exists (select 1 from "r" where "rate" is null or "rate" not between 0 and 50000 or "quality" is null or "quality" not between 0 and 25
            or "qty_min" is null or "qty_min" < 1 or "qty_max" is null or "qty_max" < "qty_min" or "qty_max" > 1000000000 or "qid" < -1) then 'invalid'
        when exists (select 1 from "r" where "type" is null or "type" not in (0, 19, 29, 30, 31, 35))
          or exists (select 1 from "r" where "type" = 30 and "item_id" not between 0 and 2)
          or exists (select 1 from "r" where "type" = 29 and not exists (select 1 from "data"."data_tbl_item_template" as "t" where "t"."id" = "r"."item_id"))
          or exists (select 1 from "r" where "type" = 0 and not exists (select 1 from "data"."data_tbl_item_template" as "t" where "t"."id" = "r"."item_id")
              and not exists (select 1 from "data"."data_tbl_equipt_template" as "t" where "t"."id" = "r"."item_id"))
          or exists (select 1 from "r" where "type" = 19 and not exists (select 1 from "data"."data_tbl_equipt_template" as "t" where "t"."id" = "r"."item_id")) then 'unknown_award'
    end;
$function$;

REVOKE ALL ON FUNCTION "public"."loot_rows_problem"(jsonb) FROM PUBLIC, "anon", "authenticated";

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

CREATE OR REPLACE FUNCTION public.shop_goods (
  p_shop integer
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', "s"."id", 'type', "s"."type", 'item_id', "s"."item_id", 'name', coalesce("e"."name", "i"."name"), 'quality', "s"."quality",
        'own_silver', "i"."price", 'own_gold', "i"."gold",
        'resell', case when coalesce("e"."tradable", "i"."tradable") > 0 then
            case when coalesce("e"."gold", "i"."gold") > 0 then 1 else trunc(coalesce("e"."price", "i"."price") / 4) end else 0 end,
        'version', coalesce((select max("h"."id") from "public"."game_data_history" as "h" where "h"."subject" = 'slot' and "h"."record_id" = "s"."id"), 0),
        'state', "public"."game_data_state"('slot', "s"."id")
    ) order by "s"."position", "s"."id"), '[]'::jsonb)
    from "data"."data_tbl_shop_slot" as "s"
    left join "data"."data_tbl_item_template" as "i" on "s"."type" <> 19 and "i"."id" = "s"."item_id"
    left join "data"."data_tbl_equipt_template" as "e" on "s"."type" = 19 and "e"."id" = "s"."item_id"
    where "s"."sid" = p_shop;
$function$;

REVOKE ALL ON FUNCTION "public"."shop_goods"(integer) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.shop_overview()
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select coalesce(jsonb_agg(jsonb_build_object('id', "g"."sid", 'npcs', coalesce("n"."names", '[]'::jsonb), 'goods', "g"."n", 'closed', "g"."closed",
        'hidden', "g"."hidden") order by "g"."sid"), '[]'::jsonb)
    from (
        select "sid"::integer as "sid", count(*) as "n", count(*) filter (where "closed") as "closed", count(*) filter (where "st" = 5) as "hidden"
        from "data"."data_tbl_shop_slot" group by 1
    ) as "g"
    left join (
        select "shop_id"::integer as "sid", jsonb_agg(distinct "name") as "names" from "data"."data_tbl_npc" where "shop_id" > 0 group by 1
    ) as "n" on "n"."sid" = "g"."sid";
$function$;

REVOKE ALL ON FUNCTION "public"."shop_overview"() FROM PUBLIC, "anon", "authenticated";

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

ALTER TABLE "public"."game_data_history"
  ADD CONSTRAINT "game_data_history_subject_check" CHECK ((subject = ANY (ARRAY['bag'::text, 'item'::text, 'gear'::text, 'slot'::text, 'loot'::text, 'boss_loot'::text])));

CREATE TRIGGER trg_boss_loot_notify
  AFTER INSERT OR DELETE OR UPDATE ON data.data_tbl_boss_loot
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.notify_table_change();

CREATE TRIGGER trg_creature_loot_notify
  AFTER INSERT OR DELETE OR UPDATE ON data.data_tbl_creature_loot
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.notify_table_change();

CREATE TRIGGER trg_shop_slot_notify
  AFTER INSERT OR DELETE OR UPDATE ON data.data_tbl_shop_slot
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.notify_table_change();

REVOKE ALL ON FUNCTION "public"."loot_rows_problem"(jsonb) FROM "game_server";

REVOKE ALL ON FUNCTION "public"."loot_rows_problem"(jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."loot_rows_problem"(jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."loot_rows_problem"(jsonb) TO "service_role";

REVOKE ALL ON FUNCTION "public"."shop_goods"(integer) FROM "game_server";

REVOKE ALL ON FUNCTION "public"."shop_goods"(integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."shop_goods"(integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."shop_goods"(integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."shop_overview"() FROM "game_server";

REVOKE ALL ON FUNCTION "public"."shop_overview"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."shop_overview"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."shop_overview"() TO "service_role";
