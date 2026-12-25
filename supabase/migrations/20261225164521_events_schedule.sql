SET local check_function_bodies = off;

CREATE TABLE "public"."event_schedule" (
  "code"           text                     NOT NULL,
  "name"           text                     NOT NULL,
  "activity_id"    integer,
  "is_built"       boolean                  NOT NULL DEFAULT true,
  "days"           smallint[]               NOT NULL DEFAULT '{}'::smallint[],
  "opens"          smallint[]               NOT NULL DEFAULT '{}'::smallint[],
  "length_minutes" smallint                 NOT NULL DEFAULT 0,
  "every_weeks"    smallint                 NOT NULL DEFAULT 1,
  "first_day"      date,
  "from_date"      date,
  "until_date"     date,
  "live_from"      timestamp with time zone,
  "stopped_at"     timestamp with time zone,
  "min_minutes"    smallint                 NOT NULL DEFAULT 10,
  "max_opens"      smallint                 NOT NULL DEFAULT 1,
  "keeps_day"      boolean                  NOT NULL DEFAULT false,
  "note"           text                     NOT NULL DEFAULT ''::text,
  "sort_order"     integer                  NOT NULL DEFAULT 0,
  "updated_at"     timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "event_schedule_check1" CHECK (((until_date IS NULL) OR (from_date IS NULL) OR (until_date >= from_date))),
  CONSTRAINT "event_schedule_check2" CHECK ((is_built OR (stopped_at IS NOT NULL))),
  CONSTRAINT "event_schedule_check3"
    CHECK
    (((NOT is_built) OR (((cardinality(days) >= 1) AND (cardinality(days) <= 7)) AND ((cardinality(opens) >= 1) AND (cardinality(opens) <= max_opens)) AND (length_minutes >=
    min_minutes)))),
  CONSTRAINT "event_schedule_check" CHECK (((every_weeks = 1) OR (first_day IS NOT NULL))),
  CONSTRAINT "event_schedule_code_check" CHECK ((code ~ '^[a-z_]{2,40}$'::text)),
  CONSTRAINT "event_schedule_days_check" CHECK ((days <@ ARRAY[(0)::smallint, (1)::smallint, (2)::smallint, (3)::smallint, (4)::smallint, (5)::smallint, (6)::smallint])),
  CONSTRAINT "event_schedule_every_weeks_check" CHECK (((every_weeks >= 1) AND (every_weeks <= 8))),
  CONSTRAINT "event_schedule_pkey" PRIMARY KEY (code)
);

ALTER TABLE "public"."event_schedule"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."event_schedule" FROM "anon", "authenticated";

CREATE TABLE "public"."timed_multipliers" (
  "id"           bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "exp_rate"     numeric(4,2)             NOT NULL DEFAULT 1,
  "drop_rate"    numeric(4,2)             NOT NULL DEFAULT 1,
  "gold_rate"    numeric(4,2)             NOT NULL DEFAULT 1,
  "starts_at"    timestamp with time zone NOT NULL,
  "ends_at"      timestamp with time zone NOT NULL,
  "note"         text                     NOT NULL DEFAULT ''::text,
  "cancelled_at" timestamp with time zone,
  "created_at"   timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "timed_multipliers_check1" CHECK (((exp_rate > (1)::numeric) OR (drop_rate > (1)::numeric) OR (gold_rate > (1)::numeric))),
  CONSTRAINT "timed_multipliers_check" CHECK (((ends_at > starts_at) AND (ends_at <= (starts_at + '31 days'::interval)))),
  CONSTRAINT "timed_multipliers_drop_rate_check" CHECK (((drop_rate >= (1)::numeric) AND (drop_rate <= (10)::numeric))),
  CONSTRAINT "timed_multipliers_exp_rate_check" CHECK (((exp_rate >= (1)::numeric) AND (exp_rate <= (10)::numeric))),
  CONSTRAINT "timed_multipliers_gold_rate_check" CHECK (((gold_rate >= (1)::numeric) AND (gold_rate <= (10)::numeric))),
  CONSTRAINT "timed_multipliers_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."timed_multipliers"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."timed_multipliers" FROM "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.add_timed_multiplier (
  p_exp    numeric,
  p_drop   numeric,
  p_gold   numeric,
  p_starts timestamp with time zone,
  p_ends   timestamp with time zone,
  p_note   text
)
  RETURNS text
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
    if p_ends <= now() then
        return 'invalid';
    end if;
    insert into "public"."timed_multipliers" ("exp_rate", "drop_rate", "gold_rate", "starts_at", "ends_at", "note")
    values (p_exp, p_drop, p_gold, greatest(p_starts, now()), p_ends, coalesce(p_note, ''));
    return 'saved';
exception
    when exclusion_violation then return 'overlap';
    when check_violation or not_null_violation or numeric_value_out_of_range then return 'invalid';
end;
$function$;

REVOKE ALL ON FUNCTION "public"."add_timed_multiplier"(numeric, numeric, numeric, timestamp WITH time zone, timestamp WITH time zone, text) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.cancel_timed_multiplier (
  p_id bigint
)
  RETURNS boolean
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    with "upd" as (
        update "public"."timed_multipliers" set "cancelled_at" = now()
        where "id" = p_id and "cancelled_at" is null and "ends_at" > now() returning 1
    )
    select exists (select 1 from "upd");
$function$;

REVOKE ALL ON FUNCTION "public"."cancel_timed_multiplier"(bigint) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.event_change_blocker (
  p_event public.event_schedule
)
  RETURNS text
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select case
        when "s"."opened_at" is null then null
        when "s"."closes_at" > now() then 'running'
        when p_event."keeps_day" then 'until_midnight'
    end
    from "public"."event_last_session"(p_event."code") as "s";
$function$;

REVOKE ALL ON FUNCTION "public"."event_change_blocker"(public.event_schedule) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.event_last_session (
  p_code text,
  OUT    opened_at timestamp with time zone,
  OUT    closes_at timestamp with time zone
)
  RETURNS record
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    with "day" as (
        select "e".*, (now() at time zone 'Asia/Ho_Chi_Minh')::date as "today" from "public"."event_schedule" as "e" where "e"."code" = p_code
    ), "session" as (
        select ("d"."today" + make_interval(mins => "o")) at time zone 'Asia/Ho_Chi_Minh' as "opened", "d"."length_minutes", "d"."stopped_at", "d"."live_from"
        from "day" as "d", unnest("d"."opens") as "o"
        where extract(dow from "d"."today")::smallint = any ("d"."days")
            and "d"."today" >= coalesce("d"."from_date", "d"."today") and "d"."today" <= coalesce("d"."until_date", "d"."today")
            and ("d"."every_weeks" = 1
                or ((date_trunc('week', "d"."today"::timestamp)::date - date_trunc('week', "d"."first_day"::timestamp)::date) / 7) % "d"."every_weeks" = 0)
    )
    select "s"."opened", least("s"."opened" + make_interval(mins => "s"."length_minutes"), "s"."stopped_at") from "session" as "s"
    where "s"."opened" <= now() and ("s"."live_from" is null or "s"."opened" >= "s"."live_from") and ("s"."stopped_at" is null or "s"."opened" < "s"."stopped_at")
    order by "s"."opened" desc limit 1;
$function$;

REVOKE ALL ON FUNCTION "public"."event_last_session"(text) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.list_event_schedule()
  RETURNS SETOF public.event_schedule
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select * from "public"."event_schedule" order by "sort_order", "code";
$function$;

REVOKE ALL ON FUNCTION "public"."list_event_schedule"() FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.list_timed_multipliers()
  RETURNS SETOF public.timed_multipliers
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select * from "public"."timed_multipliers" where "cancelled_at" is null and "ends_at" > now() order by "starts_at";
$function$;

REVOKE ALL ON FUNCTION "public"."list_timed_multipliers"() FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.save_event_schedule (
  p_code        text,
  p_days        smallint[],
  p_opens       smallint[],
  p_length      integer,
  p_every_weeks integer,
  p_first_day   date,
  p_from        date,
  p_until       date
)
  RETURNS text
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v "public"."event_schedule";
    v_days smallint[] := (select array_agg(distinct "d" order by "d") from unnest(p_days) as "d");
    v_opens smallint[] := (select array_agg(distinct "o" order by "o") from unnest(p_opens) as "o");
    v_blocker text;
begin
    select * into v from "public"."event_schedule" as "e" where "e"."code" = p_code for update;
    if v."code" is null or not v."is_built" then
        return 'not_found';
    end if;
    if v_days is null or v_opens is null or p_length is null or not v_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
        or cardinality(v_opens) > v."max_opens" or p_length not between v."min_minutes" and 1439
        or p_every_weeks is null or p_every_weeks not between 1 and 8 or (p_every_weeks > 1 and p_first_day is null)
        or p_until < p_from
        or exists (select 1 from unnest(v_opens) with ordinality as "o"("minute", "at")
            where "o"."minute" < 0 or "o"."minute" + p_length > coalesce(v_opens["o"."at" + 1], 1439)) then
        return 'invalid';
    end if;
    v_blocker := "public"."event_change_blocker"(v);
    if v_blocker is not null then
        return v_blocker;
    end if;
    update "public"."event_schedule" as "e" set "days" = v_days, "opens" = v_opens, "length_minutes" = p_length, "every_weeks" = p_every_weeks,
        "first_day" = p_first_day, "from_date" = p_from, "until_date" = p_until, "live_from" = now(), "updated_at" = now()
    where "e"."code" = p_code;
    return 'saved';
end;
$function$;

REVOKE ALL ON FUNCTION "public"."save_event_schedule"(text, smallint[], smallint[], integer, integer, date, date, date) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.switch_event (
  p_code text,
  p_on   boolean
)
  RETURNS text
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v "public"."event_schedule";
    v_blocker text;
begin
    select * into v from "public"."event_schedule" as "e" where "e"."code" = p_code for update;
    if v."code" is null or p_on is null then
        return 'not_found';
    end if;
    if not v."is_built" then
        return 'not_built';
    end if;
    if p_on = (v."stopped_at" is null) then
        return 'saved';
    end if;
    if p_on then
        v_blocker := "public"."event_change_blocker"(v);
        if v_blocker is not null then
            return v_blocker;
        end if;
    end if;
    update "public"."event_schedule" as "e" set "stopped_at" = case when p_on then null else now() end,
        "live_from" = case when p_on then now() else "e"."live_from" end, "updated_at" = now()
    where "e"."code" = p_code;
    return 'saved';
end;
$function$;

REVOKE ALL ON FUNCTION "public"."switch_event"(text, boolean) FROM PUBLIC, "anon", "authenticated";

ALTER TABLE "public"."timed_multipliers"
  ADD CONSTRAINT "timed_multipliers_one_at_a_time" EXCLUDE USING gist (tstzrange(starts_at, ends_at) WITH &&) WHERE ((cancelled_at IS NULL));

CREATE TRIGGER trg_event_schedule_notify
  AFTER INSERT OR DELETE OR UPDATE ON public.event_schedule
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_config_change();

CREATE TRIGGER trg_timed_multipliers_notify
  AFTER INSERT OR DELETE OR UPDATE ON public.timed_multipliers
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_config_change();

CREATE POLICY "game_server_reads" ON "public"."event_schedule"
  FOR SELECT
  TO "game_server"
  USING (true);

CREATE POLICY "game_server_reads" ON "public"."timed_multipliers"
  FOR SELECT
  TO "game_server"
  USING (true);

REVOKE ALL ON FUNCTION "public"."add_timed_multiplier"(numeric, numeric, numeric, timestamp WITH time zone, timestamp WITH time zone, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."add_timed_multiplier"(numeric, numeric, numeric, timestamp WITH time zone, timestamp WITH time zone, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."add_timed_multiplier"(numeric, numeric, numeric, timestamp WITH time zone, timestamp WITH time zone, text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."cancel_timed_multiplier"(bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."cancel_timed_multiplier"(bigint) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."cancel_timed_multiplier"(bigint) TO "service_role";

REVOKE ALL ON FUNCTION "public"."event_change_blocker"(public.event_schedule) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."event_change_blocker"(public.event_schedule) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."event_change_blocker"(public.event_schedule) TO "service_role";

REVOKE ALL ON FUNCTION "public"."event_last_session"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."event_last_session"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."event_last_session"(text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."list_event_schedule"() TO "game_server";

REVOKE ALL ON FUNCTION "public"."list_event_schedule"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_event_schedule"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_event_schedule"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."list_timed_multipliers"() TO "game_server";

REVOKE ALL ON FUNCTION "public"."list_timed_multipliers"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_timed_multipliers"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_timed_multipliers"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."save_event_schedule"(text, smallint[], smallint[], integer, integer, date, date, date) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_event_schedule"(text, smallint[], smallint[], integer, integer, date, date, date) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_event_schedule"(text, smallint[], smallint[], integer, integer, date, date, date) TO "service_role";

REVOKE ALL ON FUNCTION "public"."switch_event"(text, boolean) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."switch_event"(text, boolean) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."switch_event"(text, boolean) TO "service_role";

REVOKE ALL ON SEQUENCE "public"."timed_multipliers_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."timed_multipliers_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."timed_multipliers_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."timed_multipliers_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."timed_multipliers_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."timed_multipliers_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."timed_multipliers_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."timed_multipliers_id_seq" TO "service_role";

GRANT SELECT ON TABLE "public"."event_schedule" TO "game_server";

REVOKE ALL ON TABLE "public"."event_schedule" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."event_schedule" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."event_schedule" TO "service_role";

GRANT SELECT ON TABLE "public"."timed_multipliers" TO "game_server";

REVOKE ALL ON TABLE "public"."timed_multipliers" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."timed_multipliers" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."timed_multipliers" TO "service_role";

REVOKE ALL ON FUNCTION "public"."event_last_session"(text), "public"."event_change_blocker"(public.event_schedule),
  "public"."save_event_schedule"(text, smallint[], smallint[], integer, integer, date, date, date), "public"."switch_event"(text, boolean),
  "public"."add_timed_multiplier"(numeric, numeric, numeric, timestamp with time zone, timestamp with time zone, text),
  "public"."cancel_timed_multiplier"(bigint) FROM "game_server";

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE "public"."event_schedule", "public"."timed_multipliers" FROM "game_server";
