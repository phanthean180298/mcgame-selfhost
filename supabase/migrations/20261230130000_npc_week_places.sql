set local check_function_bodies = off;

create function "public"."npc_slots_fit"(p_slots jsonb)
returns boolean
language sql immutable
set search_path to ''
as $$
    select case when jsonb_typeof(p_slots) <> 'array' then false else jsonb_array_length(p_slots) <= 21 and not exists (
        select 1 from jsonb_array_elements(p_slots) as "s"("slot")
        where case
            when jsonb_typeof("s"."slot") <> 'object' or jsonb_typeof("s"."slot" -> 'days') is distinct from 'array'
                or jsonb_typeof("s"."slot" -> 'open') is distinct from 'number' or jsonb_typeof("s"."slot" -> 'length') is distinct from 'number' then true
            else jsonb_array_length("s"."slot" -> 'days') not between 1 and 7
                or ("s"."slot" ->> 'open')::numeric not between 0 and 1439 or ("s"."slot" ->> 'open')::numeric % 1 <> 0
                or ("s"."slot" ->> 'length')::numeric not between 1 and 1440 or ("s"."slot" ->> 'length')::numeric % 1 <> 0
                or exists (select 1 from jsonb_array_elements("s"."slot" -> 'days') as "d"("day") where "d"."day" not in ('0', '1', '2', '3', '4', '5', '6'))
        end
    ) end;
$$;

create function "public"."npc_spots_fit"(p_spots jsonb)
returns boolean
language sql immutable
set search_path to ''
as $$
    select case when jsonb_typeof(p_spots) <> 'array' then false else jsonb_array_length(p_spots) <= 60 and not exists (
        select 1 from jsonb_array_elements(p_spots) as "s"("spot")
        where case
            when jsonb_typeof("s"."spot") <> 'array' then true
            when jsonb_array_length("s"."spot") <> 2 or jsonb_typeof("s"."spot" -> 0) <> 'number' or jsonb_typeof("s"."spot" -> 1) <> 'number' then true
            else ("s"."spot" ->> 0)::numeric not between 0 and 100000 or ("s"."spot" ->> 0)::numeric % 1 <> 0
                or ("s"."spot" ->> 1)::numeric not between 0 and 100000 or ("s"."spot" ->> 1)::numeric % 1 <> 0
        end
    ) end;
$$;

revoke all on function "public"."npc_slots_fit"(jsonb) from public, "anon", "authenticated";
revoke all on function "public"."npc_spots_fit"(jsonb) from public, "anon", "authenticated";
grant execute on function "public"."npc_slots_fit"(jsonb) to "service_role";
grant execute on function "public"."npc_spots_fit"(jsonb) to "service_role";

alter table "public"."npc_schedule"
    add column "slots" jsonb not null default '[]'::jsonb,
    add column "spots" jsonb not null default '[]'::jsonb,
    drop constraint "npc_schedule_mode_check",
    add constraint "npc_schedule_mode_check" check ("mode" in ('data', 'event', 'hours', 'week', 'dates', 'always', 'off')),
    add constraint "npc_schedule_slots_check" check ("public"."npc_slots_fit"("slots") and ("mode" <> 'week' or "slots" <> '[]'::jsonb)),
    add constraint "npc_schedule_spots_check" check ("public"."npc_spots_fit"("spots"));
comment on column "public"."npc_schedule"."slots" is 'Hours of a week: days (0 is Sunday) the slot opens on, minute it opens, minutes it lasts.';
comment on column "public"."npc_schedule"."spots" is 'Places the person may stand at, as [x, y] on its map. Empty: the place of the data, or a random one.';

drop function "public"."list_npc_settings"();
create function "public"."list_npc_settings"()
returns table (npc_id integer, name text, map_id integer, map_name text, x integer, y integer, original text, mode text, event_code text,
    lead_minutes smallint, stay_minutes smallint, open_minute smallint, length_minutes smallint, from_date date, until_date date, is_random boolean,
    note text, slots jsonb, spots jsonb, map_width integer, map_height integer, map_spots text)
language sql stable
set search_path to ''
as $$
    select "n"."id"::integer, "n"."name"::text, "n"."pos_map_id"::integer, "m"."name"::text, "n"."pos_x"::integer, "n"."pos_y"::integer,
        coalesce("n"."at", '')::text, coalesce("s"."mode", 'data'), "s"."event_code", coalesce("s"."lead_minutes", 0::smallint), coalesce("s"."stay_minutes", 0::smallint),
        coalesce("s"."open_minute", 0::smallint), coalesce("s"."length_minutes", 0::smallint), "s"."from_date", "s"."until_date", coalesce("s"."is_random", false), coalesce("s"."note", ''),
        coalesce("s"."slots", '[]'::jsonb), coalesce("s"."spots", '[]'::jsonb), "m"."width"::integer, "m"."height"::integer, coalesce("m"."pl_battle", '')::text
    from "data"."data_tbl_npc" as "n"
    join "data"."data_tbl_map" as "m" on "m"."id" = "n"."pos_map_id"
    left join "public"."npc_schedule" as "s" on "s"."npc_id" = "n"."id"
    where "s"."npc_id" is not null
        or (coalesce("n"."at", '') not in ('', '0-23|0-6|1-31|0-11') and "n"."type" not in (10, 19, 23, 24))
    order by "n"."id";
$$;
revoke all on function "public"."list_npc_settings"() from public, "anon", "authenticated";
grant execute on function "public"."list_npc_settings"() to "service_role";

drop function "public"."save_npc_schedule"(integer[], text, text, integer, integer, integer, integer, date, date, boolean);
create function "public"."save_npc_schedule"(p_npcs integer[], p_mode text, p_event text, p_lead integer, p_stay integer, p_open integer, p_length integer,
    p_from date, p_until date, p_random boolean, p_slots jsonb, p_spots jsonb)
returns text
language plpgsql
set search_path to ''
as $$
begin
    if coalesce(cardinality(p_npcs), 0) = 0 or exists (
        select 1 from unnest(p_npcs) as "id" where not exists (select 1 from "data"."data_tbl_npc" as "n" where "n"."id" = "id"."id")
    ) then
        return 'not_found';
    end if;
    if p_spots is not null then
        if not "public"."npc_spots_fit"(p_spots) then
            return 'invalid';
        end if;
        if p_spots <> '[]'::jsonb and cardinality(p_npcs) > 1 then
            return 'one_map';
        end if;
        if exists (
            select 1 from jsonb_array_elements(p_spots) as "s"("spot"), "data"."data_tbl_npc" as "n"
            left join "data"."data_tbl_map" as "m" on "m"."id" = "n"."pos_map_id"
            where "n"."id" = p_npcs[1] and (("s"."spot" ->> 0)::numeric > coalesce("m"."width", 0) or ("s"."spot" ->> 1)::numeric > coalesce("m"."height", 0))
        ) then
            return 'outside';
        end if;
    end if;
    insert into "public"."npc_schedule" as "s"
        ("npc_id", "mode", "event_code", "lead_minutes", "stay_minutes", "open_minute", "length_minutes", "from_date", "until_date", "is_random", "slots", "spots")
    select distinct "id", p_mode, p_event, p_lead, p_stay, p_open, p_length, p_from, p_until, p_random, p_slots, coalesce(p_spots, '[]'::jsonb) from unnest(p_npcs) as "id"
    on conflict ("npc_id") do update set "mode" = excluded."mode", "event_code" = excluded."event_code", "lead_minutes" = excluded."lead_minutes",
        "stay_minutes" = excluded."stay_minutes", "open_minute" = excluded."open_minute", "length_minutes" = excluded."length_minutes",
        "from_date" = excluded."from_date", "until_date" = excluded."until_date", "is_random" = excluded."is_random", "slots" = excluded."slots",
        "spots" = case when p_spots is null then "s"."spots" else excluded."spots" end, "updated_at" = now();
    return 'saved';
exception
    when check_violation or not_null_violation or foreign_key_violation or numeric_value_out_of_range then return 'invalid';
end;
$$;
revoke all on function "public"."save_npc_schedule"(integer[], text, text, integer, integer, integer, integer, date, date, boolean, jsonb, jsonb) from public, "anon", "authenticated", "game_server";
grant execute on function "public"."save_npc_schedule"(integer[], text, text, integer, integer, integer, integer, date, date, boolean, jsonb, jsonb) to "service_role";
