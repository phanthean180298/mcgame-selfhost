SET local check_function_bodies = off;

CREATE TABLE "public"."address_rules" (
  "id"         bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "address"    inet                     NOT NULL,
  "kind"       text                     NOT NULL,
  "reason"     text                     NOT NULL,
  "until"      timestamp with time zone,
  "created_by" text                     NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "ended_by"   text,
  "ended_at"   timestamp with time zone,
  CONSTRAINT "address_rules_block_ends" CHECK (((kind = 'pass'::text) OR (until IS NOT NULL))),
  CONSTRAINT "address_rules_kind_check" CHECK ((kind = ANY (ARRAY['pass'::text, 'block'::text]))),
  CONSTRAINT "address_rules_pkey" PRIMARY KEY (id),
  CONSTRAINT "address_rules_reason_check" CHECK (((length(reason) >= 1) AND (length(reason) <= 300)))
);

ALTER TABLE "public"."address_rules"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."address_rules" FROM "anon", "authenticated";

CREATE TABLE "public"."alert_mail_rules" (
  "kind"         text                     NOT NULL,
  "is_enabled"   boolean                  NOT NULL DEFAULT false,
  "subject"      text                     NOT NULL,
  "body"         text                     NOT NULL,
  "record_until" timestamp with time zone,
  "updated_by"   text,
  "updated_at"   timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "alert_mail_rules_kind_check" CHECK ((kind = ANY (ARRAY['shared_address'::text, 'bot'::text]))),
  CONSTRAINT "alert_mail_rules_pkey" PRIMARY KEY (kind)
);

ALTER TABLE "public"."alert_mail_rules"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."alert_mail_rules" FROM "anon", "authenticated";

CREATE TABLE "public"."alert_mails" (
  "id"           bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "kind"         text                     NOT NULL,
  "alert_id"     bigint                   NOT NULL,
  "account_id"   uuid                     NOT NULL,
  "character_id" bigint                   NOT NULL,
  "subject"      text                     NOT NULL,
  "body"         text                     NOT NULL,
  "created_at"   timestamp with time zone NOT NULL DEFAULT now(),
  "sent_at"      timestamp with time zone,
  CONSTRAINT "alert_mails_alert_id_account_id_key" UNIQUE (alert_id, account_id),
  CONSTRAINT "alert_mails_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."alert_mails"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."alert_mails" FROM "anon", "authenticated";

CREATE TABLE "public"."player_alerts" (
  "id"         bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "kind"       text                     NOT NULL,
  "account_id" uuid,
  "address"    inet,
  "score"      integer                  NOT NULL DEFAULT 0,
  "evidence"   jsonb                    NOT NULL DEFAULT '{}'::jsonb,
  "status"     text                     NOT NULL DEFAULT 'new'::text,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "last_seen"  timestamp with time zone NOT NULL DEFAULT now(),
  "note"       text,
  "decided_by" text,
  "decided_at" timestamp with time zone,
  CONSTRAINT "player_alerts_kind_check" CHECK ((kind = ANY (ARRAY['shared_address'::text, 'bot'::text]))),
  CONSTRAINT "player_alerts_pkey" PRIMARY KEY (id),
  CONSTRAINT "player_alerts_status_check" CHECK ((status = ANY (ARRAY['new'::text, 'ignored'::text, 'handled'::text]))),
  CONSTRAINT "player_alerts_subject" CHECK ((num_nonnulls(account_id, address) = 1))
);

ALTER TABLE "public"."player_alerts"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."player_alerts" FROM "anon", "authenticated";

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
    delete from "public"."player_alerts" where "last_seen" < now() - make_interval(days => p_days);
    delete from "public"."address_rules" where least("ended_at", "until") < now() - make_interval(days => p_days);
end;
$function$;

CREATE OR REPLACE FUNCTION public.check_shared_addresses (
  p_accounts integer
)
  RETURNS integer
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    select count("public"."raise_player_alert"('shared_address', null, "s"."ip_address", "s"."n",
        jsonb_build_object('accounts', "s"."accounts", 'count', "s"."n", 'hours', 24)))::integer
    from (
        select "ip_address", count(distinct "account_id")::integer as "n", jsonb_agg(distinct "account_id") as "accounts"
        from "public"."login_history"
        where "was_successful" and "login_at" > now() - interval '24 hours' and "public"."is_public_address"("ip_address")
        group by "ip_address"
        having count(distinct "account_id") > p_accounts
    ) as "s"
    where p_accounts > 0 and host("s"."ip_address") not in (select "public"."passed_addresses"());
$function$;

REVOKE ALL ON FUNCTION "public"."check_shared_addresses"(integer) FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.claim_alert_mails()
  RETURNS TABLE (
    id           bigint,
    character_id bigint,
    subject      text,
    body         text
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
    perform pg_advisory_xact_lock(hashtext('claim_alert_mails'));
    update "public"."alert_mail_rules" set "record_until" = now() + interval '7 days' where "record_until" is null;
    insert into "public"."alert_mails" ("kind", "alert_id", "account_id", "character_id", "subject", "body")
    select distinct on ("a"."kind", "w"."account_id") "a"."kind", "a"."id", "w"."account_id", "c"."id", "r"."subject",
        replace("r"."body", '{ten}', "c"."name")
    from "public"."player_alerts" as "a"
    join "public"."alert_mail_rules" as "r" on "r"."kind" = "a"."kind" and "r"."is_enabled" and "r"."record_until" <= now()
    cross join lateral (
        select "a"."account_id" where "a"."account_id" is not null
        union all
        select "e"."value"::uuid from jsonb_array_elements_text(case when "a"."account_id" is null then "a"."evidence" -> 'accounts' else '[]' end) as "e"
    ) as "w" ("account_id")
    join lateral (
        select "p"."id", "p"."name" from "player"."characters" as "p"
        where "p"."account_id" = "w"."account_id" order by "p"."last_active" desc nulls last, "p"."id" limit 1
    ) as "c" on true
    where "a"."status" = 'new' and "a"."last_seen" > now() - interval '1 hour'
        and not exists (select 1 from "public"."alert_mails" as "m"
            where "m"."account_id" = "w"."account_id" and "m"."kind" = "a"."kind" and "m"."created_at" > now() - interval '24 hours')
    order by "a"."kind", "w"."account_id", "a"."id"
    on conflict do nothing;
    return query select "m"."id", "m"."character_id", "m"."subject", "m"."body"
        from "public"."alert_mails" as "m" where "m"."sent_at" is null order by "m"."id" limit 500;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."claim_alert_mails"() FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.decide_player_alert (
  p_id     bigint,
  p_status text,
  p_note   text,
  p_actor  text
)
  RETURNS text
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
    if p_status is null or p_status not in ('ignored', 'handled') or length(coalesce(p_note, '')) > 300 or coalesce(p_actor, '') = '' then
        return 'invalid';
    end if;
    update "public"."player_alerts" set "status" = p_status, "note" = nullif(btrim(p_note), ''), "decided_by" = p_actor, "decided_at" = now()
    where "id" = p_id and "status" = 'new';
    return case when found then 'saved' else 'stale' end;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."decide_player_alert"(bigint, text, text, text) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.end_address_rule (
  p_id    bigint,
  p_actor text
)
  RETURNS text
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    with "ended" as (
        update "public"."address_rules" set "ended_at" = now(), "ended_by" = p_actor
        where "id" = p_id and "ended_at" is null returning 1)
    select case when exists (select 1 from "ended") then 'saved' else 'gone' end;
$function$;

REVOKE ALL ON FUNCTION "public"."end_address_rule"(bigint, text) FROM PUBLIC, "anon", "authenticated";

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
    delete from "public"."alert_mails" where "account_id" = any(v_ids);
    delete from "public"."player_alerts" where "account_id" = any(v_ids);
    update "public"."player_alerts" as "a" set "evidence" = jsonb_set("a"."evidence", '{accounts}', (
        select coalesce(jsonb_agg("e"."value"), '[]') from jsonb_array_elements_text("a"."evidence" -> 'accounts') as "e"
        where "e"."value"::uuid <> all(v_ids)))
    where "a"."evidence" -> 'accounts' ?| v_ids::text[];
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

CREATE OR REPLACE FUNCTION public.is_address_blocked (
  p_address text
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select exists (select 1 from "public"."address_rules"
        where "address" = nullif(p_address, '')::inet and "kind" = 'block' and "ended_at" is null and "until" > now());
$function$;

REVOKE ALL ON FUNCTION "public"."is_address_blocked"(text) FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.is_public_address (
  p_address inet
)
  RETURNS boolean
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO ''
  AS $function$
    select p_address is not null and not exists (
        select 1 from unnest(array['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '127.0.0.0/8', '169.254.0.0/16', '100.64.0.0/10',
            '0.0.0.0/8', '::/127', 'fc00::/7', 'fe80::/10']::inet[]) as "own" ("range")
        where p_address <<= "own"."range");
$function$;

REVOKE ALL ON FUNCTION "public"."is_public_address"(inet) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.list_address_accounts (
  p_address text
)
  RETURNS TABLE (
    account_id  uuid,
    username    text,
    is_banned   boolean,
    characters  jsonb,
    logins      bigint,
    first_login timestamp with time zone,
    last_login  timestamp with time zone
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "a"."id", "a"."username"::text, coalesce("a"."is_banned", false),
        (select coalesce(jsonb_agg(jsonb_build_object('id', "c"."id", 'name', "c"."name") order by "c"."id"), '[]')
            from "player"."characters" as "c" where "c"."account_id" = "a"."id"),
        count(*), min("h"."login_at"), max("h"."login_at")
    from "public"."login_history" as "h" join "public"."accounts" as "a" on "a"."id" = "h"."account_id"
    where "h"."ip_address" = p_address::inet and "h"."was_successful" and "h"."login_at" > now() - interval '7 days'
    group by "a"."id" order by max("h"."login_at") desc limit 200;
$function$;

REVOKE ALL ON FUNCTION "public"."list_address_accounts"(text) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.list_addresses (
  p_address text,
  p_least   integer,
  p_limit   integer,
  p_offset  integer
)
  RETURNS TABLE (
    address       text,
    accounts_day  bigint,
    accounts_week bigint,
    last_login    timestamp with time zone,
    is_public     boolean,
    passed        jsonb,
    blocked       jsonb,
    total         bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    with "rule" as (
        select "address", "kind", jsonb_build_object('id', "id", 'reason', "reason", 'until', "until", 'by', "created_by") as "about"
        from "public"."address_rules" where "ended_at" is null and ("until" is null or "until" > now())
    ), "use" as (
        select "ip_address",
            count(distinct "account_id") filter (where "login_at" > now() - interval '24 hours') as "day",
            count(distinct "account_id") as "week", max("login_at") as "last"
        from "public"."login_history"
        where "was_successful" and "ip_address" is not null and "login_at" > now() - interval '7 days'
        group by "ip_address"
    ), "every" as (
        select coalesce("u"."ip_address", "r"."address") as "ip", coalesce("u"."day", 0) as "day", coalesce("u"."week", 0) as "week", "u"."last"
        from "use" as "u" full join (select distinct "address" from "rule") as "r" on "r"."address" = "u"."ip_address"
    )
    select host("e"."ip"), "e"."day", "e"."week", "e"."last", "public"."is_public_address"("e"."ip"),
        (select "about" from "rule" where "address" = "e"."ip" and "kind" = 'pass'),
        (select "about" from "rule" where "address" = "e"."ip" and "kind" = 'block'),
        count(*) over ()
    from "every" as "e"
    where (coalesce(p_address, '') = '' and ("e"."week" >= p_least or "e"."week" = 0)) or starts_with(host("e"."ip"), p_address)
    order by "e"."day" desc, "e"."week" desc, "e"."last" desc nulls last, "e"."ip"
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$function$;

REVOKE ALL ON FUNCTION "public"."list_addresses"(text, integer, integer, integer) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.list_player_alerts (
  p_status text,
  p_kind   text,
  p_limit  integer,
  p_offset integer
)
  RETURNS TABLE (
    id         bigint,
    kind       text,
    status     text,
    score      integer,
    evidence   jsonb,
    address    text,
    account_id uuid,
    people     jsonb,
    created_at timestamp with time zone,
    last_seen  timestamp with time zone,
    note       text,
    decided_by text,
    decided_at timestamp with time zone,
    mails      bigint,
    total      bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "a"."id", "a"."kind", "a"."status", "a"."score", "a"."evidence" - 'accounts', host("a"."address"), "a"."account_id",
        (select coalesce(jsonb_agg(jsonb_build_object('account', "u"."username", 'id', "c"."id", 'name', "c"."name") order by "u"."username"), '[]')
            from "public"."accounts" as "u"
            left join lateral (select "p"."id", "p"."name" from "player"."characters" as "p" where "p"."account_id" = "u"."id"
                order by "p"."last_active" desc nulls last, "p"."id" limit 1) as "c" on true
            where "u"."id" = "a"."account_id"
                or "u"."id" in (select "e"."value"::uuid from jsonb_array_elements_text(coalesce("a"."evidence" -> 'accounts', '[]')) as "e")),
        "a"."created_at", "a"."last_seen", "a"."note", "a"."decided_by", "a"."decided_at",
        (select count(*) from "public"."alert_mails" as "m" where "m"."alert_id" = "a"."id" and "m"."sent_at" is not null),
        count(*) over ()
    from "public"."player_alerts" as "a"
    where (p_status is null or "a"."status" = p_status) and (p_kind is null or "a"."kind" = p_kind)
    order by "a"."last_seen" desc, "a"."id" desc
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$function$;

REVOKE ALL ON FUNCTION "public"."list_player_alerts"(text, text, integer, integer) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.mark_alert_mail_sent (
  p_id bigint
)
  RETURNS void
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    update "public"."alert_mails" set "sent_at" = now() where "id" = p_id and "sent_at" is null;
$function$;

REVOKE ALL ON FUNCTION "public"."mark_alert_mail_sent"(bigint) FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.passed_addresses()
  RETURNS SETOF text
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select host("address") from "public"."address_rules"
    where "kind" = 'pass' and "ended_at" is null and ("until" is null or "until" > now());
$function$;

REVOKE ALL ON FUNCTION "public"."passed_addresses"() FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.raise_player_alert (
  p_kind       text,
  p_account_id uuid,
  p_address    inet,
  p_score      integer,
  p_evidence   jsonb
)
  RETURNS bigint
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_id bigint;
begin
    perform pg_advisory_xact_lock(hashtext('player_alert:' || p_kind || coalesce(p_account_id::text, host(p_address))));
    update "public"."player_alerts" set "last_seen" = now(), "score" = greatest("score", p_score), "evidence" = p_evidence
    where "kind" = p_kind and "status" = 'new'
        and "account_id" is not distinct from p_account_id and "address" is not distinct from p_address;
    if found or exists (
        select 1 from "public"."player_alerts"
        where "kind" = p_kind and "status" <> 'new' and "decided_at" > now() - interval '7 days'
            and "account_id" is not distinct from p_account_id and "address" is not distinct from p_address) then
        return null;
    end if;
    insert into "public"."player_alerts" ("kind", "account_id", "address", "score", "evidence")
    values (p_kind, p_account_id, p_address, p_score, p_evidence) returning "id" into v_id;
    return v_id;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."raise_player_alert"(text, uuid, inet, integer, jsonb) FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.save_alert_mail_rule (
  p_kind    text,
  p_enabled boolean,
  p_subject text,
  p_body    text,
  p_actor   text
)
  RETURNS text
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
    if p_enabled is null or length(btrim(coalesce(p_subject, ''))) not between 1 and 50 or length(btrim(coalesce(p_body, ''))) not between 1 and 450
        or replace(p_body, '{ten}', '') ~ '[{}<>]' or p_subject ~ '[{}<>]' then
        return 'invalid';
    end if;
    update "public"."alert_mail_rules" set "is_enabled" = p_enabled, "subject" = btrim(p_subject), "body" = btrim(p_body),
        "updated_by" = p_actor, "updated_at" = now()
    where "kind" = p_kind;
    return case when found then 'saved' else 'invalid' end;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."save_alert_mail_rule"(text, boolean, text, text, text) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.set_address_rule (
  p_address text,
  p_kind    text,
  p_hours   integer,
  p_reason  text,
  p_actor   text
)
  RETURNS text
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_address inet;
begin
    if not pg_input_is_valid(p_address, 'inet') then
        return 'invalid_address';
    end if;
    v_address := p_address::inet;
    if masklen(v_address) <> (case family(v_address) when 4 then 32 else 128 end) then
        return 'invalid_address';
    end if;
    if p_kind is null or p_kind not in ('pass', 'block') or length(btrim(coalesce(p_reason, ''))) not between 1 and 300 or coalesce(p_actor, '') = '' then
        return 'invalid';
    end if;
    if p_kind = 'block' and not "public"."is_public_address"(v_address) then
        return 'own_address';
    end if;
    if p_kind = 'block' and (p_hours is null or p_hours not between 1 and 720) or p_hours is not null and p_hours not between 1 and 8760 then
        return 'invalid_time';
    end if;
    perform pg_advisory_xact_lock(hashtext('address_rule:' || host(v_address)));
    update "public"."address_rules" set "ended_at" = now(), "ended_by" = p_actor
    where "address" = v_address and "kind" = p_kind and "ended_at" is null;
    insert into "public"."address_rules" ("address", "kind", "reason", "until", "created_by")
    values (v_address, p_kind, btrim(p_reason), now() + make_interval(hours => p_hours), p_actor);
    if p_kind = 'pass' then
        update "public"."player_alerts" set "status" = 'ignored', "decided_by" = p_actor, "decided_at" = now(), "note" = btrim(p_reason)
        where "kind" = 'shared_address' and "address" = v_address and "status" = 'new';
    end if;
    return 'saved';
end;
$function$;

REVOKE ALL ON FUNCTION "public"."set_address_rule"(text, text, integer, text, text) FROM PUBLIC, "anon", "authenticated";

ALTER TABLE "public"."alert_mails"
  ADD CONSTRAINT "alert_mails_account_id_fkey" FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;

ALTER TABLE "public"."player_alerts"
  ADD CONSTRAINT "player_alerts_account_id_fkey" FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;

ALTER TABLE "public"."alert_mails"
  ADD CONSTRAINT "alert_mails_alert_id_fkey" FOREIGN KEY (alert_id) REFERENCES public.player_alerts(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX address_rules_open ON public.address_rules USING btree (address, kind)
  WHERE (ended_at IS NULL);

CREATE INDEX alert_mails_by_account ON public.alert_mails USING btree (account_id, kind, created_at DESC);

CREATE INDEX alert_mails_unsent ON public.alert_mails USING btree (id)
  WHERE (sent_at IS NULL);

CREATE INDEX idx_login_history_address ON public.login_history USING btree (ip_address, login_at DESC)
  WHERE was_successful;

CREATE INDEX player_alerts_by_account ON public.player_alerts USING btree (account_id)
  WHERE (account_id IS NOT NULL);

CREATE INDEX player_alerts_by_time ON public.player_alerts USING btree (status, last_seen DESC);

CREATE UNIQUE INDEX player_alerts_open_account ON public.player_alerts USING btree (kind, account_id)
  WHERE ((status = 'new'::text) AND (account_id IS NOT NULL));

CREATE UNIQUE INDEX player_alerts_open_address ON public.player_alerts USING btree (kind, address)
  WHERE ((status = 'new'::text) AND (address IS NOT NULL));

GRANT EXECUTE ON FUNCTION "public"."check_shared_addresses"(integer) TO "game_server";

REVOKE ALL ON FUNCTION "public"."check_shared_addresses"(integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."check_shared_addresses"(integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."claim_alert_mails"() TO "game_server";

REVOKE ALL ON FUNCTION "public"."claim_alert_mails"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."claim_alert_mails"() TO "postgres";

REVOKE ALL ON FUNCTION "public"."decide_player_alert"(bigint, text, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."decide_player_alert"(bigint, text, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."decide_player_alert"(bigint, text, text, text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."end_address_rule"(bigint, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."end_address_rule"(bigint, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."end_address_rule"(bigint, text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."is_address_blocked"(text) TO "game_server";

REVOKE ALL ON FUNCTION "public"."is_address_blocked"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."is_address_blocked"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."is_public_address"(inet) TO "game_server";

REVOKE ALL ON FUNCTION "public"."is_public_address"(inet) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."is_public_address"(inet) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."is_public_address"(inet) TO "service_role";

REVOKE ALL ON FUNCTION "public"."list_address_accounts"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_address_accounts"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_address_accounts"(text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."list_addresses"(text, integer, integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_addresses"(text, integer, integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_addresses"(text, integer, integer, integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."list_player_alerts"(text, text, integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_player_alerts"(text, text, integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_player_alerts"(text, text, integer, integer) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."mark_alert_mail_sent"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "public"."mark_alert_mail_sent"(bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."mark_alert_mail_sent"(bigint) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."passed_addresses"() TO "game_server";

REVOKE ALL ON FUNCTION "public"."passed_addresses"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."passed_addresses"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."raise_player_alert"(text, uuid, inet, integer, jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "public"."raise_player_alert"(text, uuid, inet, integer, jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."raise_player_alert"(text, uuid, inet, integer, jsonb) TO "postgres";

REVOKE ALL ON FUNCTION "public"."save_alert_mail_rule"(text, boolean, text, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_alert_mail_rule"(text, boolean, text, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."save_alert_mail_rule"(text, boolean, text, text, text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."set_address_rule"(text, text, integer, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."set_address_rule"(text, text, integer, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."set_address_rule"(text, text, integer, text, text) TO "service_role";

REVOKE ALL ON SEQUENCE "public"."address_rules_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."address_rules_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."address_rules_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."address_rules_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."address_rules_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."address_rules_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."address_rules_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."address_rules_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."alert_mails_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."alert_mails_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."alert_mails_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."alert_mails_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."alert_mails_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."alert_mails_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."alert_mails_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."alert_mails_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."player_alerts_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."player_alerts_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."player_alerts_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."player_alerts_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."player_alerts_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."player_alerts_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."player_alerts_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."player_alerts_id_seq" TO "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."address_rules" TO "game_server";

REVOKE ALL ON TABLE "public"."address_rules" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."address_rules" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."address_rules" TO "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."alert_mail_rules" TO "game_server";

REVOKE ALL ON TABLE "public"."alert_mail_rules" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."alert_mail_rules" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."alert_mail_rules" TO "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."alert_mails" TO "game_server";

REVOKE ALL ON TABLE "public"."alert_mails" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."alert_mails" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."alert_mails" TO "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."player_alerts" TO "game_server";

REVOKE ALL ON TABLE "public"."player_alerts" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."player_alerts" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."player_alerts" TO "service_role";

REVOKE ALL ON FUNCTION "public"."decide_player_alert"(bigint, text, text, text), "public"."end_address_rule"(bigint, text),
  "public"."list_address_accounts"(text), "public"."list_addresses"(text, integer, integer, integer),
  "public"."list_player_alerts"(text, text, integer, integer), "public"."save_alert_mail_rule"(text, boolean, text, text, text),
  "public"."set_address_rule"(text, text, integer, text, text) FROM "game_server";
