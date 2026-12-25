SET local check_function_bodies = off;

CREATE TABLE "player"."ranking_hidden" (
  "character_id" bigint                   NOT NULL,
  "reason"       text                     NOT NULL,
  "hidden_by"    text                     NOT NULL,
  "hidden_at"    timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "ranking_hidden_pkey" PRIMARY KEY (character_id),
  CONSTRAINT "ranking_hidden_reason_check" CHECK (((char_length(reason) >= 1) AND (char_length(reason) <= 300)))
);

ALTER TABLE "player"."ranking_hidden"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "player"."ranking_snapshot_rows" (
  "snapshot_id"  bigint  NOT NULL,
  "place"        integer NOT NULL,
  "character_id" bigint  NOT NULL,
  "name"         text    NOT NULL,
  "guild"        text    NOT NULL,
  "value"        bigint  NOT NULL,
  CONSTRAINT "ranking_snapshot_rows_pkey" PRIMARY KEY (snapshot_id, place)
);

ALTER TABLE "player"."ranking_snapshot_rows"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "player"."ranking_snapshots" (
  "id"          bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "category"    text                     NOT NULL,
  "note"        text                     NOT NULL,
  "taken_by"    text                     NOT NULL,
  "taken_at"    timestamp with time zone NOT NULL DEFAULT now(),
  "rewarded_by" text,
  "rewarded_at" timestamp with time zone,
  "reward"      jsonb,
  CONSTRAINT "ranking_snapshots_category_check" CHECK ((category = ANY (ARRAY['exp'::text, 'money'::text, 'pop'::text, 'achPoint'::text]))),
  CONSTRAINT "ranking_snapshots_note_check" CHECK (((char_length(note) >= 1) AND (char_length(note) <= 100))),
  CONSTRAINT "ranking_snapshots_pkey" PRIMARY KEY (id)
);

ALTER TABLE "player"."ranking_snapshots"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."announcement_sends" (
  "id"              bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "announcement_id" bigint                   NOT NULL,
  "due_at"          timestamp with time zone NOT NULL,
  "claimed_at"      timestamp with time zone NOT NULL DEFAULT now(),
  "sent_at"         timestamp with time zone,
  "reached"         integer,
  CONSTRAINT "announcement_sends_announcement_id_due_at_key" UNIQUE (announcement_id, due_at),
  CONSTRAINT "announcement_sends_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."announcement_sends"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."announcement_sends" FROM "anon", "authenticated";

CREATE TABLE "public"."announcements" (
  "id"            bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "kind"          text                     NOT NULL,
  "body"          text                     NOT NULL,
  "send_at"       timestamp with time zone NOT NULL,
  "every_minutes" integer,
  "until"         timestamp with time zone,
  "status"        text                     NOT NULL DEFAULT 'waiting'::text,
  "created_by"    text                     NOT NULL,
  "created_at"    timestamp with time zone NOT NULL DEFAULT now(),
  "cancelled_by"  text,
  "cancelled_at"  timestamp with time zone,
  CONSTRAINT "announcements_body_check"
    CHECK ((((char_length(body) >= 1) AND (char_length(body) <= 200)) AND (body !~ '[<>&[:cntrl:]]'::text) AND (POSITION(('[@'::text) IN (body)) = 0))),
  CONSTRAINT "announcements_every_minutes_check" CHECK (((every_minutes >= 5) AND (every_minutes <= 10080))),
  CONSTRAINT "announcements_kind_check" CHECK ((kind = ANY (ARRAY['middle'::text, 'chat'::text, 'login'::text]))),
  CONSTRAINT "announcements_pkey" PRIMARY KEY (id),
  CONSTRAINT "announcements_repeat_ends" CHECK ((((every_minutes IS NULL) AND (kind <> 'login'::text)) OR (until IS NOT NULL))),
  CONSTRAINT "announcements_status_check" CHECK ((status = ANY (ARRAY['waiting'::text, 'done'::text, 'missed'::text, 'cancelled'::text]))),
  CONSTRAINT "announcements_until_later" CHECK (((until IS NULL) OR (until > created_at)))
);

ALTER TABLE "public"."announcements"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."announcements" FROM "anon", "authenticated";

CREATE TABLE "public"."site_posts" (
  "id"         bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "kind"       text                     NOT NULL,
  "slug"       text                     NOT NULL,
  "title"      text                     NOT NULL,
  "summary"    text                     NOT NULL DEFAULT ''::text,
  "body"       text                     NOT NULL DEFAULT ''::text,
  "body_html"  text                     NOT NULL DEFAULT ''::text,
  "image_url"  text,
  "link_url"   text,
  "sort_order" integer                  NOT NULL DEFAULT 0,
  "status"     text                     NOT NULL DEFAULT 'draft'::text,
  "publish_at" timestamp with time zone,
  "created_by" text                     NOT NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_by" text                     NOT NULL,
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "site_posts_body_check" CHECK ((char_length(body) <= 20000)),
  CONSTRAINT "site_posts_image_url_check" CHECK ((image_url ~ '^(https://|/)[^\s"''<>]+$'::text)),
  CONSTRAINT "site_posts_kind_check" CHECK ((kind = ANY (ARRAY['news'::text, 'event'::text, 'guide'::text, 'banner'::text, 'link'::text]))),
  CONSTRAINT "site_posts_link_url_check" CHECK ((link_url ~ '^(https://|/)[^\s"''<>]+$'::text)),
  CONSTRAINT "site_posts_pkey" PRIMARY KEY (id),
  CONSTRAINT "site_posts_published_has_time" CHECK (((status <> 'published'::text) OR (publish_at IS NOT NULL))),
  CONSTRAINT "site_posts_slug_check" CHECK (((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text) AND (length(slug) <= 80))),
  CONSTRAINT "site_posts_slug_key" UNIQUE (slug),
  CONSTRAINT "site_posts_status_check" CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text, 'hidden'::text]))),
  CONSTRAINT "site_posts_summary_check" CHECK ((char_length(summary) <= 300)),
  CONSTRAINT "site_posts_title_check" CHECK (((char_length(title) >= 1) AND (char_length(title) <= 120)))
);

ALTER TABLE "public"."site_posts"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."site_posts" FROM "anon", "authenticated";

CREATE OR REPLACE FUNCTION player.hide_from_ranking (
  p_character_id bigint,
  p_reason       text,
  p_actor        text
)
  RETURNS text
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
    if p_reason is null or char_length(btrim(p_reason)) not between 1 and 300 then
        return 'invalid';
    end if;
    if not exists (select 1 from "player"."characters" where "id" = p_character_id) then
        return 'gone';
    end if;
    insert into "player"."ranking_hidden" ("character_id", "reason", "hidden_by") values (p_character_id, btrim(p_reason), p_actor)
    on conflict ("character_id") do nothing;
    return 'saved';
end;
$function$;

CREATE OR REPLACE FUNCTION player.list_ranking_hidden()
  RETURNS TABLE (
    character_id bigint,
    name         text,
    reason       text,
    hidden_by    text,
    hidden_at    timestamp with time zone
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "h"."character_id", "c"."name"::text, "h"."reason", "h"."hidden_by", "h"."hidden_at"
    from "player"."ranking_hidden" as "h" join "player"."characters" as "c" on "c"."id" = "h"."character_id"
    order by "h"."hidden_at" desc;
$function$;

CREATE OR REPLACE FUNCTION player.list_ranking_snapshots()
  RETURNS TABLE (
    id          bigint,
    category    text,
    note        text,
    taken_by    text,
    taken_at    timestamp with time zone,
    rewarded_by text,
    rewarded_at timestamp with time zone,
    reward      jsonb,
    people      bigint,
    mails       bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "s"."id", "s"."category", "s"."note", "s"."taken_by", "s"."taken_at", "s"."rewarded_by", "s"."rewarded_at", "s"."reward",
        (select count(*) from "player"."ranking_snapshot_rows" as "r" where "r"."snapshot_id" = "s"."id"),
        (select coalesce(sum("m"."sent_count"), 0) from "player"."mail_campaigns" as "m"
            where "m"."reference" in (select 'ranking:' || "s"."id" || ':' || "n" from generate_series(1, 10) as "n"))
    from "player"."ranking_snapshots" as "s" order by "s"."id" desc limit 100;
$function$;

CREATE OR REPLACE FUNCTION player.ranking_board (
  p_category text,
  p_limit    integer
)
  RETURNS TABLE (
    character_id bigint,
    name         text,
    guild        text,
    value        bigint
  )
  LANGUAGE plpgsql
  STABLE
  SET search_path TO ''
  AS $function$
#variable_conflict use_column
begin
    return query
    with "score" as (
        select "p"."character_id" as "id", "p"."level"::bigint as "main", "p"."experience" as "tie"
        from "player"."character_progression" as "p" where p_category = 'exp'
        union all
        select "w"."character_id", case p_category when 'money' then "w"."money" else "w"."pop" end, 0
        from "player"."character_wallet" as "w" where p_category in ('money', 'pop')
        union all
        select "a"."character_id", sum("t"."award")::bigint, 0
        from "player"."character_achievements" as "a"
        join "data"."data_tbl_achievement" as "t" on "t"."id" = "a"."achievement_id"
        where p_category = 'achPoint' and "a"."is_completed"
        group by "a"."character_id"
    )
    select "c"."id", "c"."name"::text, coalesce("g"."name", '')::text, "s"."main"
    from "score" as "s"
    join "player"."characters" as "c" on "c"."id" = "s"."id"
    join "public"."accounts" as "u" on "u"."id" = "c"."account_id"
    left join "player"."guilds" as "g" on "g"."id" = "c"."guild_id"
    where "s"."main" > 0 and coalesce("c"."gm_level", 0) = 0
      and not (coalesce("u"."is_banned", false) and ("u"."ban_expiry" is null or "u"."ban_expiry" > now()))
      and not exists (select 1 from "player"."ranking_hidden" as "h" where "h"."character_id" = "c"."id")
    order by "s"."main" desc, "s"."tie" desc, "c"."id"
    limit p_limit;
end;
$function$;

CREATE OR REPLACE FUNCTION player.reward_ranking (
  p_snapshot_id bigint,
  p_subject     text,
  p_body        text,
  p_tiers       jsonb,
  p_actor       text
)
  RETURNS text
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
    v_snapshot "player"."ranking_snapshots";
    v_tier record;
    v_places integer := 0;
    v_people bigint[];
begin
    if p_subject is null or char_length(btrim(p_subject)) not between 1 and 50 or p_body is null or char_length(btrim(p_body)) not between 1 and 450
        or p_subject ~ '[<>{}]' or p_body ~ '[<>{}]' or jsonb_typeof(p_tiers) is distinct from 'array' or jsonb_array_length(p_tiers) not between 1 and 10 then
        return 'invalid';
    end if;
    select * into v_snapshot from "player"."ranking_snapshots" where "id" = p_snapshot_id for update;
    if v_snapshot."id" is null then
        return 'gone';
    end if;
    if v_snapshot."rewarded_at" is not null then
        return 'already';
    end if;
    for v_tier in
        select "t".*, row_number() over (order by "t"."first") as "at" from jsonb_to_recordset(p_tiers)
            as "t" ("first" integer, "last" integer, "money" bigint, "gold" integer, "item_id" integer, "item_type" integer, "count" integer, "bound" boolean)
        order by "t"."first"
    loop
        if num_nulls(v_tier."first", v_tier."last", v_tier."money", v_tier."gold") > 0 or v_tier."first" <= v_places or v_tier."last" < v_tier."first" or v_tier."last" > 50
            or v_tier."money" not between 0 and 1000000000 or v_tier."gold" not between 0 and 1000000
            or num_nonnulls(v_tier."item_id", v_tier."item_type", v_tier."count") not in (0, 3) or v_tier."count" not between 1 and 9999
            or (v_tier."money" = 0 and v_tier."gold" = 0 and v_tier."item_id" is null) then
            raise exception using errcode = 'P0001', message = 'invalid_tier';
        end if;
        v_places := v_tier."last";
        select array_agg("r"."character_id") into v_people
        from "player"."ranking_snapshot_rows" as "r"
        join "player"."characters" as "c" on "c"."id" = "r"."character_id"
        join "public"."accounts" as "u" on "u"."id" = "c"."account_id"
        where "r"."snapshot_id" = p_snapshot_id and "r"."place" between v_tier."first" and v_tier."last"
            and not exists (select 1 from "player"."ranking_hidden" as "h" where "h"."character_id" = "r"."character_id")
            and not (coalesce("u"."is_banned", false) and ("u"."ban_expiry" is null or "u"."ban_expiry" > now()));
        continue when v_people is null;
        perform "player"."create_mail_campaign"('ranking:' || p_snapshot_id || ':' || v_tier."at", btrim(p_subject), btrim(p_body), v_tier."money", v_tier."gold",
            v_tier."item_id", v_tier."item_type", v_tier."count", coalesce(v_tier."bound", true), v_people, p_actor);
    end loop;
    update "player"."ranking_snapshots" set "rewarded_by" = p_actor, "rewarded_at" = now(),
        "reward" = jsonb_build_object('subject', btrim(p_subject), 'body', btrim(p_body), 'tiers', p_tiers)
    where "id" = p_snapshot_id;
    return 'saved';
exception when raise_exception then
    if sqlerrm = 'invalid_tier' then
        return 'invalid_tier';
    end if;
    raise;
end;
$function$;

CREATE OR REPLACE FUNCTION player.show_in_ranking (
  p_character_id bigint
)
  RETURNS text
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    with "gone" as (delete from "player"."ranking_hidden" where "character_id" = p_character_id returning 1)
    select case when exists (select 1 from "gone") then 'saved' else 'gone' end;
$function$;

CREATE OR REPLACE FUNCTION player.take_ranking_snapshot (
  p_category text,
  p_note     text,
  p_actor    text
)
  RETURNS text
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_id bigint;
begin
    if p_category is null or p_category not in ('exp', 'money', 'pop', 'achPoint') or p_note is null or char_length(btrim(p_note)) not between 1 and 100 then
        return 'invalid';
    end if;
    insert into "player"."ranking_snapshots" ("category", "note", "taken_by") values (p_category, btrim(p_note), p_actor) returning "id" into v_id;
    insert into "player"."ranking_snapshot_rows" ("snapshot_id", "place", "character_id", "name", "guild", "value")
    select v_id, "b"."place", "b"."character_id", "b"."name", "b"."guild", "b"."value"
    from "player"."ranking_board"(p_category, 50) with ordinality as "b" ("character_id", "name", "guild", "value", "place");
    if not found then
        delete from "player"."ranking_snapshots" where "id" = v_id;
        return 'empty_board';
    end if;
    return 'saved';
end;
$function$;

CREATE OR REPLACE FUNCTION public.account_overview (
  p_id uuid
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select jsonb_build_object(
        'account', jsonb_build_object('id', "a"."id", 'username', "a"."username", 'created_at', "a"."created_at", 'last_login', "a"."last_login",
            'is_banned', coalesce("a"."is_banned", false) and ("a"."ban_expiry" is null or "a"."ban_expiry" > now()),
            'ban_reason', "a"."ban_reason", 'ban_expiry', "a"."ban_expiry"),
        'characters', (select coalesce(jsonb_agg(jsonb_build_object('id', "c"."id", 'name', "c"."name", 'level', "p"."level", 'last_active', "c"."last_active") order by "c"."id"), '[]')
            from "player"."characters" as "c" left join "player"."character_progression" as "p" on "p"."character_id" = "c"."id" where "c"."account_id" = p_id),
        'addresses', (select coalesce(jsonb_agg(to_jsonb("g") order by "g"."last_login" desc), '[]') from (
            select host("l"."ip_address") as "address", count(*) filter (where "l"."was_successful") as "logins",
                count(*) filter (where not "l"."was_successful") as "failed", max("l"."login_at") as "last_login"
            from "public"."login_history" as "l" where "l"."account_id" = p_id and "l"."ip_address" is not null
            group by "l"."ip_address" order by max("l"."login_at") desc limit 20) as "g"),
        'alerts', (select coalesce(jsonb_agg(to_jsonb("g") order by "g"."id" desc), '[]') from (
            select "w"."id", "w"."kind", "w"."status", "w"."last_seen", "w"."evidence" - 'accounts' as "evidence", host("w"."address") as "address"
            from "public"."player_alerts" as "w" where "w"."account_id" = p_id or "w"."evidence" -> 'accounts' ? p_id::text
            order by "w"."id" desc limit 20) as "g"),
        'donate', (select jsonb_build_object('donate', "d"."donate", 'coin', "d"."coin") from "public"."donate_accounts" as "d" where "d"."account_id" = p_id),
        'ledger', (select coalesce(jsonb_agg(to_jsonb("g") order by "g"."id" desc), '[]') from (
            select "l"."id", "l"."asset", "l"."amount", "l"."balance", "l"."reason", "l"."created_at"
            from "public"."donate_ledger" as "l" where "l"."account_id" = p_id order by "l"."id" desc limit 20) as "g"),
        'mails', (select coalesce(jsonb_agg(to_jsonb("g") order by "g"."id" desc), '[]') from (
            select "m"."id", "c"."name" as "character", "m"."sender_name" as "sender", "m"."title", coalesce("m"."money", 0) as "money", coalesce("m"."gold", 0) as "gold",
                coalesce("m"."has_attachments", false) as "has_item", "m"."claimed_at", "m"."read_at", "m"."created_at"
            from "player"."mails" as "m" join "player"."characters" as "c" on "c"."id" = "m"."recipient_id"
            where "c"."account_id" = p_id and "m"."sender_id" is null order by "m"."id" desc limit 20) as "g"),
        'bans', (select coalesce(jsonb_agg(to_jsonb("g") order by "g"."id" desc), '[]') from (
            select "l"."id", "l"."action", "l"."actor", "l"."reason", "l"."created_at"
            from "player"."gm_action_log" as "l" join "player"."characters" as "c" on "c"."id" = "l"."target_id"
            where "c"."account_id" = p_id and "l"."action" in ('ban_account', 'unban_account') and "l"."succeeded"
            order by "l"."id" desc limit 20) as "g"))
    from "public"."accounts" as "a" where "a"."id" = p_id and "a"."closed_at" is null;
$function$;

REVOKE ALL ON FUNCTION "public"."account_overview"(uuid) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.add_announcement (
  p_kind    text,
  p_body    text,
  p_send_at timestamp with time zone,
  p_every   integer,
  p_until   timestamp with time zone,
  p_actor   text
)
  RETURNS text
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_start timestamptz := greatest(coalesce(p_send_at, now()), now());
begin
    if p_kind is null or p_kind not in ('middle', 'chat', 'login') or p_body is null
        or char_length(btrim(p_body)) not between 1 and 200 or p_body ~ '[<>&[:cntrl:]]' or position('[@' in p_body) > 0 then
        return 'invalid_text';
    end if;
    if p_send_at < now() - interval '10 minutes' or v_start > now() + interval '90 days'
        or p_until <= v_start or p_until > v_start + interval '90 days'
        or p_every not between 5 and 10080 or (p_every is not null and p_kind = 'login')
        or ((p_every is not null or p_kind = 'login') and p_until is null)
        or (p_every is null and p_kind <> 'login' and p_until is not null) then
        return 'invalid_time';
    end if;
    insert into "public"."announcements" ("kind", "body", "send_at", "every_minutes", "until", "created_by")
    values (p_kind, btrim(p_body), v_start, p_every, p_until, p_actor);
    return 'saved';
end;
$function$;

REVOKE ALL ON FUNCTION "public"."add_announcement"(text, text, timestamp WITH time zone, integer, timestamp WITH time zone, text) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.cancel_announcement (
  p_id    bigint,
  p_actor text
)
  RETURNS text
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    with "done" as (
        update "public"."announcements" set "status" = 'cancelled', "cancelled_by" = p_actor, "cancelled_at" = now()
        where "id" = p_id and "status" = 'waiting' returning 1
    )
    select case when exists (select 1 from "done") then 'saved' else 'gone' end;
$function$;

REVOKE ALL ON FUNCTION "public"."cancel_announcement"(bigint, text) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.claim_announcements()
  RETURNS TABLE (
    send_id bigint,
    kind    text,
    body    text
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
#variable_conflict use_column
declare
    v_one "public"."announcements";
    v_next timestamptz;
    v_send bigint;
begin
    for v_one in
        select * from "public"."announcements" as "a"
        where "a"."status" = 'waiting' and "a"."kind" <> 'login' and "a"."send_at" <= now()
        order by "a"."send_at", "a"."id" limit 20 for update skip locked
    loop
        v_send := null;
        if v_one."send_at" > now() - interval '10 minutes' then
            insert into "public"."announcement_sends" ("announcement_id", "due_at") values (v_one."id", v_one."send_at")
            on conflict do nothing returning "announcement_sends"."id" into v_send;
        end if;
        v_next := v_one."send_at" + make_interval(mins => v_one."every_minutes")
            * (floor(extract(epoch from now() - v_one."send_at") / (v_one."every_minutes" * 60)) + 1);
        update "public"."announcements" as "a" set
            "send_at" = case when v_next <= v_one."until" then v_next else "a"."send_at" end,
            "status" = case when v_next <= v_one."until" then 'waiting' when v_send is null and v_one."every_minutes" is null then 'missed' else 'done' end
        where "a"."id" = v_one."id";
        if v_send is not null then
            return query select v_send, v_one."kind", v_one."body";
        end if;
    end loop;
    return query select null::bigint, "a"."kind", "a"."body" from "public"."announcements" as "a"
        where "a"."status" = 'waiting' and "a"."kind" = 'login' and now() between "a"."send_at" and "a"."until"
        order by "a"."id" desc limit 3;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."claim_announcements"() FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.list_announcements (
  p_limit  integer,
  p_offset integer
)
  RETURNS TABLE (
    id            bigint,
    kind          text,
    body          text,
    status        text,
    send_at       timestamp with time zone,
    every_minutes integer,
    until         timestamp with time zone,
    created_by    text,
    created_at    timestamp with time zone,
    cancelled_by  text,
    cancelled_at  timestamp with time zone,
    sends         bigint,
    unsure        bigint,
    last_sent     timestamp with time zone,
    last_reached  integer,
    total         bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "a"."id", "a"."kind", "a"."body",
        case when "a"."status" = 'waiting' and "a"."kind" = 'login' and "a"."until" <= now() then 'done' else "a"."status" end,
        "a"."send_at", "a"."every_minutes", "a"."until", "a"."created_by", "a"."created_at", "a"."cancelled_by", "a"."cancelled_at",
        "s"."sends", "s"."unsure", "s"."last_sent",
        (select "l"."reached" from "public"."announcement_sends" as "l" where "l"."announcement_id" = "a"."id" and "l"."sent_at" is not null
            order by "l"."sent_at" desc limit 1),
        count(*) over ()
    from "public"."announcements" as "a"
    cross join lateral (
        select count("n"."sent_at") as "sends", count(*) filter (where "n"."sent_at" is null and "n"."claimed_at" < now() - interval '1 minute') as "unsure",
            max("n"."sent_at") as "last_sent"
        from "public"."announcement_sends" as "n" where "n"."announcement_id" = "a"."id"
    ) as "s"
    order by ("a"."status" = 'waiting' and ("a"."kind" <> 'login' or "a"."until" > now())) desc, "a"."id" desc
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$function$;

REVOKE ALL ON FUNCTION "public"."list_announcements"(integer, integer) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.mark_announcement_sent (
  p_send_id bigint,
  p_reached integer
)
  RETURNS void
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    update "public"."announcement_sends" set "sent_at" = now(), "reached" = p_reached where "id" = p_send_id and "sent_at" is null;
$function$;

REVOKE ALL ON FUNCTION "public"."mark_announcement_sent"(bigint, integer) FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.published_site_posts (
  p_kind   text,
  p_slug   text,
  p_limit  integer,
  p_offset integer
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select coalesce(jsonb_agg("g"."post" order by "g"."at"), '[]') from (
        select row_number() over (order by "p"."sort_order", "p"."publish_at" desc, "p"."id" desc) as "at",
            jsonb_strip_nulls(jsonb_build_object('kind', "p"."kind", 'slug', "p"."slug", 'title', "p"."title", 'summary', "p"."summary",
                'html', case when p_slug is not null then "p"."body_html" end, 'image', "p"."image_url", 'link', "p"."link_url", 'publishedAt', "p"."publish_at")) as "post"
        from "public"."site_posts" as "p"
        where "p"."status" = 'published' and "p"."publish_at" <= now()
            and (p_kind is null or "p"."kind" = p_kind) and (p_slug is null or "p"."slug" = p_slug)
        order by 1 limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0)
    ) as "g";
$function$;

REVOKE ALL ON FUNCTION "public"."published_site_posts"(text, text, integer, integer) FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.search_accounts (
  p_search text,
  p_filter text,
  p_online uuid[],
  p_limit  integer,
  p_offset integer
)
  RETURNS TABLE (
    id           uuid,
    username     text,
    characters   jsonb,
    is_banned    boolean,
    ban_expiry   timestamp with time zone,
    new_alerts   bigint,
    last_login   timestamp with time zone,
    last_address text,
    created_at   timestamp with time zone,
    total        bigint
  )
  LANGUAGE plpgsql
  STABLE
  SET search_path TO ''
  AS $function$
#variable_conflict use_column
declare
    v_like text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
    v_number bigint := case when p_search ~ '^\d{1,15}$' then p_search::bigint end;
    v_account uuid := case when p_search ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then p_search::uuid end;
    v_address inet;
begin
    if p_search ~ '[.:]' then
        begin
            v_address := p_search::inet;
        exception when others then
            v_address := null;
        end;
    end if;
    return query
    with "found" as (
        select "a".* from "public"."accounts" as "a"
        where "a"."closed_at" is null
          and (coalesce(p_search, '') = '' or "a"."username" ilike v_like or "a"."id" = v_account
            or "a"."id" in (select "c"."account_id" from "player"."characters" as "c" where "c"."name" ilike v_like or "c"."id" = v_number)
            or (v_address is not null and "a"."id" in (select "l"."account_id" from "public"."login_history" as "l"
                where "l"."ip_address" = v_address and "l"."was_successful")))
          and case p_filter
            when 'online' then "a"."id" = any (coalesce(p_online, '{}'))
            when 'banned' then "a"."is_banned" and ("a"."ban_expiry" is null or "a"."ban_expiry" > now())
            when 'alert' then exists (select 1 from "public"."player_alerts" as "w" where "w"."status" = 'new'
                and ("w"."account_id" = "a"."id" or "w"."evidence" -> 'accounts' ? "a"."id"::text))
            else true end
    ), "page" as (
        select "f".*, count(*) over () as "all" from "found" as "f"
        order by "f"."last_login" desc nulls last, "f"."id"
        limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
    )
    select "f"."id", "f"."username"::text,
        (select coalesce(jsonb_agg(jsonb_build_object('id', "c"."id", 'name', "c"."name", 'level', "p"."level") order by "c"."id"), '[]')
            from "player"."characters" as "c" left join "player"."character_progression" as "p" on "p"."character_id" = "c"."id" where "c"."account_id" = "f"."id"),
        coalesce("f"."is_banned", false) and ("f"."ban_expiry" is null or "f"."ban_expiry" > now()), "f"."ban_expiry",
        (select count(*) from "public"."player_alerts" as "w" where "w"."status" = 'new'
            and ("w"."account_id" = "f"."id" or "w"."evidence" -> 'accounts' ? "f"."id"::text)),
        "f"."last_login",
        (select host("l"."ip_address") from "public"."login_history" as "l" where "l"."account_id" = "f"."id" and "l"."was_successful"
            order by "l"."login_at" desc limit 1),
        "f"."created_at", "f"."all"
    from "page" as "f"
    order by "f"."last_login" desc nulls last, "f"."id";
end;
$function$;

REVOKE ALL ON FUNCTION "public"."search_accounts"(text, text, uuid[], integer, integer) FROM PUBLIC, "anon", "authenticated";

ALTER TABLE "player"."ranking_hidden"
  ADD CONSTRAINT "ranking_hidden_character_id_fkey" FOREIGN KEY (character_id) REFERENCES player.characters(id) ON DELETE CASCADE;

ALTER TABLE "player"."ranking_snapshot_rows"
  ADD CONSTRAINT "ranking_snapshot_rows_snapshot_id_fkey" FOREIGN KEY (snapshot_id) REFERENCES player.ranking_snapshots(id) ON DELETE CASCADE;

ALTER TABLE "public"."announcement_sends"
  ADD CONSTRAINT "announcement_sends_announcement_id_fkey" FOREIGN KEY (announcement_id) REFERENCES public.announcements(id) ON DELETE CASCADE;

CREATE INDEX announcements_waiting ON public.announcements USING btree (send_at)
  WHERE (status = 'waiting'::text);

CREATE INDEX site_posts_open ON public.site_posts USING btree (kind, sort_order, publish_at DESC)
  WHERE (status = 'published'::text);

REVOKE ALL ON FUNCTION "player"."hide_from_ranking"(bigint, text, text) FROM PUBLIC;

REVOKE ALL ON FUNCTION "player"."hide_from_ranking"(bigint, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."hide_from_ranking"(bigint, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."hide_from_ranking"(bigint, text, text) TO "service_role";

REVOKE ALL ON FUNCTION "player"."list_ranking_hidden"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "player"."list_ranking_hidden"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."list_ranking_hidden"() TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."list_ranking_hidden"() TO "service_role";

REVOKE ALL ON FUNCTION "player"."list_ranking_snapshots"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "player"."list_ranking_snapshots"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."list_ranking_snapshots"() TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."list_ranking_snapshots"() TO "service_role";

REVOKE ALL ON FUNCTION "player"."reward_ranking"(bigint, text, text, jsonb, text) FROM PUBLIC;

REVOKE ALL ON FUNCTION "player"."reward_ranking"(bigint, text, text, jsonb, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."reward_ranking"(bigint, text, text, jsonb, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."reward_ranking"(bigint, text, text, jsonb, text) TO "service_role";

REVOKE ALL ON FUNCTION "player"."show_in_ranking"(bigint) FROM PUBLIC;

REVOKE ALL ON FUNCTION "player"."show_in_ranking"(bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."show_in_ranking"(bigint) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."show_in_ranking"(bigint) TO "service_role";

REVOKE ALL ON FUNCTION "player"."take_ranking_snapshot"(text, text, text) FROM PUBLIC;

REVOKE ALL ON FUNCTION "player"."take_ranking_snapshot"(text, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."take_ranking_snapshot"(text, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."take_ranking_snapshot"(text, text, text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."account_overview"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."account_overview"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."account_overview"(uuid) TO "service_role";

REVOKE ALL ON FUNCTION "public"."add_announcement"(text, text, timestamp WITH time zone, integer, timestamp WITH time zone, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."add_announcement"(text, text, timestamp WITH time zone, integer, timestamp WITH time zone, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."add_announcement"(text, text, timestamp WITH time zone, integer, timestamp WITH time zone, text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."cancel_announcement"(bigint, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."cancel_announcement"(bigint, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."cancel_announcement"(bigint, text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."claim_announcements"() TO "game_server";

REVOKE ALL ON FUNCTION "public"."claim_announcements"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."claim_announcements"() TO "postgres";

REVOKE ALL ON FUNCTION "public"."list_announcements"(integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_announcements"(integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_announcements"(integer, integer) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."mark_announcement_sent"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "public"."mark_announcement_sent"(bigint, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."mark_announcement_sent"(bigint, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."published_site_posts"(text, text, integer, integer) TO "game_server";

REVOKE ALL ON FUNCTION "public"."published_site_posts"(text, text, integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."published_site_posts"(text, text, integer, integer) TO "postgres";

REVOKE ALL ON FUNCTION "public"."search_accounts"(text, text, uuid[], integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."search_accounts"(text, text, uuid[], integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."search_accounts"(text, text, uuid[], integer, integer) TO "service_role";

GRANT SELECT, USAGE ON SEQUENCE "player"."ranking_snapshots_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."ranking_snapshots_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "player"."ranking_snapshots_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."announcement_sends_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."announcement_sends_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."announcement_sends_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."announcement_sends_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."announcement_sends_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."announcement_sends_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."announcement_sends_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."announcement_sends_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."announcements_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."announcements_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."announcements_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."announcements_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."announcements_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."announcements_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."announcements_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."announcements_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."site_posts_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."site_posts_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."site_posts_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."site_posts_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."site_posts_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."site_posts_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."site_posts_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."site_posts_id_seq" TO "service_role";

GRANT SELECT ON TABLE "player"."ranking_hidden" TO "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."ranking_hidden" TO "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."ranking_snapshot_rows" TO "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."ranking_snapshots" TO "service_role";

GRANT INSERT, SELECT, UPDATE ON TABLE "public"."announcement_sends" TO "game_server";

REVOKE ALL ON TABLE "public"."announcement_sends" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."announcement_sends" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."announcement_sends" TO "service_role";

GRANT INSERT, SELECT, UPDATE ON TABLE "public"."announcements" TO "game_server";

REVOKE ALL ON TABLE "public"."announcements" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."announcements" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."announcements" TO "service_role";

GRANT SELECT ON TABLE "public"."site_posts" TO "game_server";

REVOKE ALL ON TABLE "public"."site_posts" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."site_posts" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."site_posts" TO "service_role";

CREATE OR REPLACE FUNCTION public.erase_closed_accounts(p_days integer)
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
    update "player"."ranking_snapshot_rows" set "name" = 'closed_' || "character_id" where "character_id" in
        (select "id" from "player"."characters" where "account_id" = any(v_ids));
    update "player"."characters" set "name" = 'closed_' || "id" where "account_id" = any(v_ids);
    update "public"."accounts"
    set "username" = 'closed_' || "id", "password_hash" = '', "secondary_password" = null, "email" = null, "phone_key" = null
    where "id" = any(v_ids);
    return cardinality(v_ids);
end;
$function$;

REVOKE ALL ON TABLE "player"."ranking_snapshots", "player"."ranking_snapshot_rows" FROM "anon", "authenticated", "game_server";

REVOKE ALL ON TABLE "player"."ranking_hidden" FROM "anon", "authenticated";

REVOKE INSERT, UPDATE, DELETE ON TABLE "player"."ranking_hidden", "public"."site_posts" FROM "game_server";

REVOKE DELETE ON TABLE "public"."announcements", "public"."announcement_sends" FROM "game_server";

REVOKE ALL ON FUNCTION "public"."add_announcement"(text, text, timestamptz, integer, timestamptz, text), "public"."cancel_announcement"(bigint, text),
  "public"."list_announcements"(integer, integer), "public"."search_accounts"(text, text, uuid[], integer, integer), "public"."account_overview"(uuid),
  "player"."hide_from_ranking"(bigint, text, text), "player"."show_in_ranking"(bigint), "player"."list_ranking_hidden"(),
  "player"."take_ranking_snapshot"(text, text, text), "player"."list_ranking_snapshots"(),
  "player"."reward_ranking"(bigint, text, text, jsonb, text) FROM "game_server";
