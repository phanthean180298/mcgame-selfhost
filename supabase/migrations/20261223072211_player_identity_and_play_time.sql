SET local check_function_bodies = off;

DROP INDEX "public"."accounts_phone_key";

DROP FUNCTION "public"."get_account_phone"(text);

DROP FUNCTION "public"."register_account"(uuid, text, text, text, text);

ALTER TABLE "public"."accounts"
  DROP COLUMN "phone";

CREATE TABLE "public"."account_consents" (
  "id"          bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "account_id"  uuid                     NOT NULL,
  "document"    text                     NOT NULL,
  "version"     text                     NOT NULL,
  "accepted_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "account_consents_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."account_consents"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."account_consents" FROM "anon", "authenticated", "service_role";

CREATE TABLE "public"."account_identity" (
  "account_id"  uuid                     NOT NULL,
  "sealed"      bytea                    NOT NULL,
  "by_guardian" boolean                  NOT NULL DEFAULT false,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "account_identity_pkey" PRIMARY KEY (account_id)
);

ALTER TABLE "public"."account_identity"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."account_identity" FROM "anon", "authenticated", "service_role";

CREATE TABLE "public"."play_time" (
  "account_id" uuid    NOT NULL,
  "day"        date    NOT NULL,
  "seconds"    integer NOT NULL,
  CONSTRAINT "play_time_pkey" PRIMARY KEY (account_id, day),
  CONSTRAINT "play_time_seconds_check" CHECK ((seconds >= 0))
);

ALTER TABLE "public"."play_time"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."play_time" FROM "anon", "authenticated", "service_role";

REVOKE ALL ON SEQUENCE "public"."account_consents_id_seq" FROM "anon";

REVOKE ALL ON SEQUENCE "public"."account_consents_id_seq" FROM "authenticated";

REVOKE ALL ON SEQUENCE "public"."account_consents_id_seq" FROM "service_role";

ALTER TABLE "public"."accounts"
  ADD COLUMN "phone_key" text;

ALTER TABLE "public"."accounts"
  ADD COLUMN "closed_at" timestamp WITH time zone;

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
    delete from "public"."play_time" where "day" < current_date - p_days;
end;
$function$;

CREATE OR REPLACE FUNCTION public.add_play_time (
  p_accounts uuid[],
  p_seconds  integer[]
)
  RETURNS TABLE (
    account_id uuid,
    seconds    integer
  )
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    insert into "public"."play_time" as "t" ("account_id", "day", "seconds")
    select "a"."id", (now() at time zone 'Asia/Ho_Chi_Minh')::date, sum(greatest("p"."seconds", 0))::integer
    from unnest(p_accounts, p_seconds) as "p" ("id", "seconds")
    join "public"."accounts" as "a" on "a"."id" = "p"."id"
    group by "a"."id"
    order by "a"."id"
    on conflict ("account_id", "day") do update set "seconds" = "t"."seconds" + excluded."seconds"
    returning "t"."account_id", "t"."seconds";
$function$;

REVOKE ALL ON FUNCTION "public"."add_play_time"(uuid[], integer[]) FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.close_account (
  p_account_id uuid
)
  RETURNS boolean
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    with "closed" as (
        update "public"."accounts" set "closed_at" = now()
        where "id" = p_account_id and "closed_at" is null returning 1
    )
    select exists (select 1 from "closed");
$function$;

REVOKE ALL ON FUNCTION "public"."close_account"(uuid) FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.erase_closed_accounts (
  p_days integer
)
  RETURNS integer
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
    v_ids uuid[];
begin
    if p_days < 180 then
        raise exception 'player information must be kept for at least 180 days';
    end if;
    select coalesce(array_agg("id"), '{}') into v_ids from (
        select "id" from "public"."accounts"
        where "closed_at" < now() - make_interval(days => p_days) and "username" <> 'closed_' || "id"
        limit 500
    ) as "due";
    delete from "public"."account_identity" where "account_id" = any(v_ids);
    delete from "public"."play_time" where "account_id" = any(v_ids);
    delete from "public"."login_history" where "account_id" = any(v_ids);
    delete from "player"."support_requests" where "account_id" = any(v_ids);
    delete from "player"."chat_mutes" where "account_id" = any(v_ids);
    delete from "player"."chat_logs" where "character_id" in
        (select "id" from "player"."characters" where "account_id" = any(v_ids));
    update "player"."characters" set "name" = 'closed_' || "id" where "account_id" = any(v_ids);
    update "public"."accounts"
    set "username" = 'closed_' || "id", "password_hash" = '', "secondary_password" = null, "email" = null, "phone_key" = null
    where "id" = any(v_ids);
    return cardinality(v_ids);
end;
$function$;

REVOKE ALL ON FUNCTION "public"."erase_closed_accounts"(integer) FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.export_account (
  p_account_id uuid
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select jsonb_build_object(
        'account', (select jsonb_build_object('username', "username", 'email', "email", 'createdAt', "created_at", 'lastLogin', "last_login", 'banned', "is_banned")
            from "public"."accounts" where "id" = p_account_id),
        'consents', (select coalesce(jsonb_agg(jsonb_build_object('document', "document", 'version', "version", 'acceptedAt', "accepted_at") order by "id"), '[]')
            from "public"."account_consents" where "account_id" = p_account_id),
        'characters', (select coalesce(jsonb_agg(jsonb_build_object('name', "name", 'createdAt', "created_at", 'lastActive', "last_active") order by "id"), '[]')
            from "player"."characters" where "account_id" = p_account_id),
        'signIns', (select coalesce(jsonb_agg(jsonb_build_object('at', "login_at", 'address', host("ip_address"), 'successful', "was_successful") order by "login_at"), '[]')
            from "public"."login_history" where "account_id" = p_account_id),
        'playTime', (select coalesce(jsonb_agg(jsonb_build_object('day', "day", 'minutes', "seconds" / 60) order by "day"), '[]')
            from "public"."play_time" where "account_id" = p_account_id),
        'chat', (select coalesce(jsonb_agg(jsonb_build_object('at', "l"."created_at", 'character', "l"."character_name", 'message', "l"."message") order by "l"."created_at"), '[]')
            from "player"."chat_logs" as "l" join "player"."characters" as "c" on "c"."id" = "l"."character_id" where "c"."account_id" = p_account_id),
        'supportRequests', (select coalesce(jsonb_agg(jsonb_build_object('at', "created_at", 'message', "message", 'answer', "answer") order by "id"), '[]')
            from "player"."support_requests" where "account_id" = p_account_id)
    );
$function$;

REVOKE ALL ON FUNCTION "public"."export_account"(uuid) FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.get_account_by_username (
  p_username text
)
  RETURNS SETOF public.accounts
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select * from "public"."accounts" where "username" = p_username and "closed_at" is null;
$function$;

CREATE OR REPLACE FUNCTION public.get_account_identity (
  p_account_id uuid
)
  RETURNS bytea
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "sealed" from "public"."account_identity" where "account_id" = p_account_id;
$function$;

REVOKE ALL ON FUNCTION "public"."get_account_identity"(uuid) FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.get_account_phone_key (
  p_username text
)
  RETURNS text
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "phone_key" from "public"."accounts" where "username" = p_username and "closed_at" is null;
$function$;

REVOKE ALL ON FUNCTION "public"."get_account_phone_key"(text) FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.get_play_time (
  p_account_id uuid
)
  RETURNS integer
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select coalesce(sum("seconds"), 0)::integer from "public"."play_time"
    where "account_id" = p_account_id and "day" = (now() at time zone 'Asia/Ho_Chi_Minh')::date;
$function$;

REVOKE ALL ON FUNCTION "public"."get_play_time"(uuid) FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.register_account (
  p_id                uuid,
  p_username          text,
  p_password_hash     text,
  p_email             text,
  p_phone_key         text,
  p_identity          bytea,
  p_by_guardian       boolean,
  p_documents_version text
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
    insert into "public"."accounts" ("id", "username", "password_hash", "email", "phone_key", "created_at")
    values (p_id, p_username, p_password_hash, nullif(p_email, ''), p_phone_key, now())
    on conflict do nothing;
    if not found then
        return false;
    end if;
    insert into "public"."account_identity" ("account_id", "sealed", "by_guardian")
    values (p_id, p_identity, p_by_guardian);
    insert into "public"."account_consents" ("account_id", "document", "version")
    select p_id, "document", p_documents_version from unnest(array['terms', 'privacy']) as "document";
    return true;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."register_account"(uuid, text, text, text, text, bytea, boolean, text) FROM PUBLIC, "anon", "authenticated", "service_role";

ALTER TABLE "public"."account_consents"
  ADD CONSTRAINT "account_consents_account_id_fkey" FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;

ALTER TABLE "public"."account_identity"
  ADD CONSTRAINT "account_identity_account_id_fkey" FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;

ALTER TABLE "public"."play_time"
  ADD CONSTRAINT "play_time_account_id_fkey" FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX accounts_phone_key_key ON public.accounts USING btree (phone_key)
  WHERE (phone_key IS NOT NULL);

CREATE INDEX idx_account_consents_account ON public.account_consents USING btree (account_id);

CREATE INDEX idx_accounts_closed_at ON public.accounts USING btree (closed_at)
  WHERE (closed_at IS NOT NULL);

GRANT EXECUTE ON FUNCTION "public"."add_play_time"(uuid[], integer[]) TO "game_server";

REVOKE ALL ON FUNCTION "public"."add_play_time"(uuid[], integer[]) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."add_play_time"(uuid[], integer[]) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."close_account"(uuid) TO "game_server";

REVOKE ALL ON FUNCTION "public"."close_account"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."close_account"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."erase_closed_accounts"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "public"."erase_closed_accounts"(integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."erase_closed_accounts"(integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."export_account"(uuid) TO "game_server";

REVOKE ALL ON FUNCTION "public"."export_account"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."export_account"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_account_identity"(uuid) TO "game_server";

REVOKE ALL ON FUNCTION "public"."get_account_identity"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_account_identity"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_account_phone_key"(text) TO "game_server";

REVOKE ALL ON FUNCTION "public"."get_account_phone_key"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_account_phone_key"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_play_time"(uuid) TO "game_server";

REVOKE ALL ON FUNCTION "public"."get_play_time"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_play_time"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."register_account"(uuid, text, text, text, text, bytea, boolean, text) TO "game_server";

REVOKE ALL ON FUNCTION "public"."register_account"(uuid, text, text, text, text, bytea, boolean, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."register_account"(uuid, text, text, text, text, bytea, boolean, text) TO "postgres";

GRANT SELECT, USAGE ON SEQUENCE "public"."account_consents_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "public"."account_consents_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."account_consents_id_seq" TO "postgres";

GRANT INSERT, SELECT ON TABLE "public"."account_consents" TO "game_server";

REVOKE ALL ON TABLE "public"."account_consents" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."account_consents" TO "postgres";

GRANT DELETE, INSERT, SELECT ON TABLE "public"."account_identity" TO "game_server";

REVOKE ALL ON TABLE "public"."account_identity" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."account_identity" TO "postgres";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."play_time" TO "game_server";

REVOKE ALL ON TABLE "public"."play_time" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."play_time" TO "postgres";
