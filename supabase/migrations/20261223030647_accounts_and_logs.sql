SET local check_function_bodies = off;

ALTER TABLE "public"."accounts"
  ADD COLUMN "phone" character varying(15);

CREATE OR REPLACE FUNCTION player.purge_old_logs (
  p_days integer
)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
    if p_days < 30 then
        raise exception 'logs must be kept for at least 30 days';
    end if;
    delete from "player"."chat_logs" where "created_at" < now() - make_interval(days => p_days);
    delete from "public"."login_history" where "login_at" < now() - make_interval(days => p_days);
end;
$function$;

CREATE OR REPLACE FUNCTION player.record_chat (
  p_character_id   bigint,
  p_character_name text,
  p_channel        integer,
  p_message        text
)
  RETURNS void
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    insert into "player"."chat_logs" ("character_id", "character_name", "channel", "message")
    values (p_character_id, p_character_name, p_channel, p_message);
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
begin
    perform pg_advisory_xact_lock(hashtext('restore_item:' || p_character_id));
    select "snapshot" into v_snapshot from "player"."item_ledger"
    where "id" = p_ledger_id and "action" = 'delete' and "from_character_id" = p_character_id;
    if v_snapshot is null then
        raise exception 'no deleted item in this record';
    end if;
    if exists (select 1 from "player"."item_ledger" where "reason" = 'restore:' || p_ledger_id) then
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

CREATE OR REPLACE FUNCTION player.top_currency_gains (
  p_from  timestamp with time zone,
  p_to    timestamp with time zone,
  p_limit integer
)
  RETURNS TABLE (
    currency       text,
    character_id   bigint,
    character_name text,
    gained         numeric,
    typical_gain   numeric
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    with "gains" as (
        select "l"."currency", "l"."character_id", sum("l"."delta") as "gained"
        from "player"."currency_ledger" as "l"
        where "l"."created_at" >= p_from and "l"."created_at" < p_to and "l"."delta" > 0
        group by 1, 2
    ), "typical" as (
        select "currency", (percentile_cont(0.5) within group (order by "gained"))::numeric as "median" from "gains" group by 1
    )
    select "g"."currency", "g"."character_id", "c"."name"::text, "g"."gained", "t"."median"
    from "gains" as "g"
    join "typical" as "t" using ("currency")
    left join "player"."characters" as "c" on "c"."id" = "g"."character_id"
    order by "g"."gained" / greatest("t"."median", 1) desc, "g"."gained" desc
    limit least(p_limit, 200);
$function$;

CREATE OR REPLACE FUNCTION public.get_account_phone (
  p_username text
)
  RETURNS text
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "phone"::text from "public"."accounts" where "username" = p_username;
$function$;

REVOKE ALL ON FUNCTION "public"."get_account_phone"(text) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.record_login (
  p_username   text,
  p_ip         text,
  p_successful boolean,
  p_reason     text
)
  RETURNS void
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    insert into "public"."login_history" ("account_id", "ip_address", "was_successful", "failure_reason")
    select "id", nullif(p_ip, '')::inet, p_successful, nullif(p_reason, '')
    from "public"."accounts" where "username" = p_username;
$function$;

REVOKE ALL ON FUNCTION "public"."record_login"(text, text, boolean, text) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.register_account (
  p_id            uuid,
  p_username      text,
  p_password_hash text,
  p_email         text,
  p_phone         text
)
  RETURNS boolean
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
    perform pg_advisory_xact_lock(hashtext('register:' || lower(p_username)));
    if exists (select 1 from "public"."accounts" where lower("username") = lower(p_username)) then
        return false;
    end if;
    insert into "public"."accounts" ("id", "username", "password_hash", "email", "phone", "created_at")
    values (p_id, p_username, p_password_hash, nullif(p_email, ''), p_phone, now())
    on conflict do nothing;
    return found;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."register_account"(uuid, text, text, text, text) FROM PUBLIC, "anon", "authenticated";

CREATE INDEX idx_item_ledger_reason ON player.item_ledger USING btree (reason)
  WHERE (reason ~~ 'restore:%'::text);

CREATE UNIQUE INDEX accounts_phone_key ON public.accounts USING btree (phone)
  WHERE (phone IS NOT NULL);

REVOKE ALL ON FUNCTION "player"."purge_old_logs"(integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."purge_old_logs"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."purge_old_logs"(integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."purge_old_logs"(integer) TO "postgres";

REVOKE ALL ON FUNCTION "player"."record_chat"(bigint, text, integer, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."record_chat"(bigint, text, integer, text) TO "game_server";

REVOKE ALL ON FUNCTION "player"."record_chat"(bigint, text, integer, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."record_chat"(bigint, text, integer, text) TO "postgres";

REVOKE ALL ON FUNCTION "player"."restore_deleted_item"(bigint, bigint) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."restore_deleted_item"(bigint, bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."restore_deleted_item"(bigint, bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."restore_deleted_item"(bigint, bigint) TO "postgres";

REVOKE ALL ON FUNCTION "player"."top_currency_gains"(timestamp WITH time zone, timestamp WITH time zone, integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."top_currency_gains"(timestamp WITH time zone, timestamp WITH time zone, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."top_currency_gains"(timestamp WITH time zone, timestamp WITH time zone, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."top_currency_gains"(timestamp WITH time zone, timestamp WITH time zone, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."top_currency_gains"(timestamp WITH time zone, timestamp WITH time zone, integer) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."get_account_phone"(text) TO "game_server";

REVOKE ALL ON FUNCTION "public"."get_account_phone"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_account_phone"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_account_phone"(text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."record_login"(text, text, boolean, text) TO "game_server";

REVOKE ALL ON FUNCTION "public"."record_login"(text, text, boolean, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."record_login"(text, text, boolean, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."record_login"(text, text, boolean, text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."register_account"(uuid, text, text, text, text) TO "game_server";

REVOKE ALL ON FUNCTION "public"."register_account"(uuid, text, text, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."register_account"(uuid, text, text, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."register_account"(uuid, text, text, text, text) TO "service_role";
