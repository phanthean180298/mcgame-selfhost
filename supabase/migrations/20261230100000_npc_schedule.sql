SET local check_function_bodies = off;

CREATE TABLE "public"."npc_schedule" (
  "npc_id"         integer                  NOT NULL,
  "mode"           text                     NOT NULL,
  "event_code"     text,
  "lead_minutes"   smallint                 NOT NULL DEFAULT 0,
  "stay_minutes"   smallint                 NOT NULL DEFAULT 0,
  "open_minute"    smallint                 NOT NULL DEFAULT 0,
  "length_minutes" smallint                 NOT NULL DEFAULT 0,
  "from_date"      date,
  "until_date"     date,
  "is_random"      boolean                  NOT NULL DEFAULT false,
  "note"           text                     NOT NULL DEFAULT ''::text,
  "updated_at"     timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "npc_schedule_pkey" PRIMARY KEY (npc_id),
  CONSTRAINT "npc_schedule_event_code_fkey" FOREIGN KEY (event_code) REFERENCES public.event_schedule(code),
  CONSTRAINT "npc_schedule_mode_check" CHECK ((mode = ANY (ARRAY['data'::text, 'event'::text, 'hours'::text, 'dates'::text, 'always'::text, 'off'::text]))),
  CONSTRAINT "npc_schedule_event_check" CHECK (((mode = 'event'::text) = (event_code IS NOT NULL))),
  CONSTRAINT "npc_schedule_lead_check" CHECK (((lead_minutes >= 0) AND (lead_minutes <= 1439) AND (stay_minutes >= 0) AND (stay_minutes <= 1439))),
  CONSTRAINT "npc_schedule_hours_check" CHECK (((open_minute >= 0) AND (open_minute <= 1439) AND (length_minutes >= 0) AND (length_minutes <= 1440) AND ((mode <> 'hours'::text) OR (length_minutes >= 1)))),
  CONSTRAINT "npc_schedule_dates_check" CHECK (((mode <> 'dates'::text) OR ((from_date IS NOT NULL) AND (until_date IS NOT NULL) AND (until_date >= from_date)))),
  CONSTRAINT "npc_schedule_note_check" CHECK ((char_length(note) <= 200))
);

CREATE INDEX "npc_schedule_event_code_idx" ON "public"."npc_schedule" USING btree (event_code);

ALTER TABLE "public"."npc_schedule"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."npc_schedule" FROM "anon", "authenticated", "game_server";

GRANT SELECT ON TABLE "public"."npc_schedule" TO "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."npc_schedule" TO "service_role";

CREATE POLICY "game_server_reads" ON "public"."npc_schedule" FOR SELECT TO "game_server" USING (true);

CREATE OR REPLACE FUNCTION public.list_npc_schedule()
  RETURNS SETOF public.npc_schedule
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select * from "public"."npc_schedule" order by "npc_id";
$function$;

REVOKE ALL ON FUNCTION "public"."list_npc_schedule"() FROM PUBLIC, "anon", "authenticated";

GRANT EXECUTE ON FUNCTION "public"."list_npc_schedule"() TO "game_server", "service_role";

CREATE OR REPLACE FUNCTION public.list_npc_settings()
  RETURNS TABLE(npc_id integer, name text, map_id integer, map_name text, x integer, y integer, original text, mode text, event_code text, lead_minutes smallint, stay_minutes smallint, open_minute smallint, length_minutes smallint, from_date date, until_date date, is_random boolean, note text)
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "n"."id"::integer, "n"."name"::text, "n"."pos_map_id"::integer, "m"."name"::text, "n"."pos_x"::integer, "n"."pos_y"::integer,
        coalesce("n"."at", '')::text, coalesce("s"."mode", 'data'), "s"."event_code", coalesce("s"."lead_minutes", 0::smallint), coalesce("s"."stay_minutes", 0::smallint),
        coalesce("s"."open_minute", 0::smallint), coalesce("s"."length_minutes", 0::smallint), "s"."from_date", "s"."until_date", coalesce("s"."is_random", false), coalesce("s"."note", '')
    from "data"."data_tbl_npc" as "n"
    join "data"."data_tbl_map" as "m" on "m"."id" = "n"."pos_map_id"
    left join "public"."npc_schedule" as "s" on "s"."npc_id" = "n"."id"
    where "s"."npc_id" is not null
        or (coalesce("n"."at", '') not in ('', '0-23|0-6|1-31|0-11') and "n"."type" not in (10, 19, 23, 24))
    order by "n"."id";
$function$;

REVOKE ALL ON FUNCTION "public"."list_npc_settings"() FROM PUBLIC, "anon", "authenticated";

GRANT EXECUTE ON FUNCTION "public"."list_npc_settings"() TO "service_role";

CREATE OR REPLACE FUNCTION public.save_npc_schedule (
  p_npcs   integer[],
  p_mode   text,
  p_event  text,
  p_lead   integer,
  p_stay   integer,
  p_open   integer,
  p_length integer,
  p_from   date,
  p_until  date,
  p_random boolean
)
  RETURNS text
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
    if coalesce(cardinality(p_npcs), 0) = 0 or exists (
        select 1 from unnest(p_npcs) as "id" where not exists (select 1 from "data"."data_tbl_npc" as "n" where "n"."id" = "id"."id")
    ) then
        return 'not_found';
    end if;
    insert into "public"."npc_schedule" as "s"
        ("npc_id", "mode", "event_code", "lead_minutes", "stay_minutes", "open_minute", "length_minutes", "from_date", "until_date", "is_random")
    select distinct "id", p_mode, p_event, p_lead, p_stay, p_open, p_length, p_from, p_until, p_random from unnest(p_npcs) as "id"
    on conflict ("npc_id") do update set "mode" = excluded."mode", "event_code" = excluded."event_code", "lead_minutes" = excluded."lead_minutes",
        "stay_minutes" = excluded."stay_minutes", "open_minute" = excluded."open_minute", "length_minutes" = excluded."length_minutes",
        "from_date" = excluded."from_date", "until_date" = excluded."until_date", "is_random" = excluded."is_random", "updated_at" = now();
    return 'saved';
exception
    when check_violation or not_null_violation or foreign_key_violation or numeric_value_out_of_range then return 'invalid';
end;
$function$;

REVOKE ALL ON FUNCTION "public"."save_npc_schedule"(integer[], text, text, integer, integer, integer, integer, date, date, boolean) FROM PUBLIC, "anon", "authenticated", "game_server";

GRANT EXECUTE ON FUNCTION "public"."save_npc_schedule"(integer[], text, text, integer, integer, integer, integer, date, date, boolean) TO "service_role";

CREATE TRIGGER trg_npc_schedule_notify
  AFTER INSERT OR DELETE OR UPDATE ON public.npc_schedule
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_config_change();
