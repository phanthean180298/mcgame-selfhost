SET local check_function_bodies = off;

CREATE TABLE "player"."mail_campaigns" (
  "id"                bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "reference"         text                     NOT NULL,
  "subject"           character varying(100)   NOT NULL,
  "content"           text                     NOT NULL,
  "money"             bigint                   NOT NULL DEFAULT 0,
  "gold"              integer                  NOT NULL DEFAULT 0,
  "template_id"       integer,
  "item_type"         integer,
  "stack_count"       integer,
  "is_bound"          boolean                  NOT NULL DEFAULT true,
  "recipient_ids"     bigint[],
  "last_character_id" bigint                   NOT NULL DEFAULT 0,
  "max_character_id"  bigint                   NOT NULL,
  "sent_count"        integer                  NOT NULL DEFAULT 0,
  "created_by"        text                     NOT NULL,
  "created_at"        timestamp with time zone NOT NULL DEFAULT now(),
  "finished_at"       timestamp with time zone,
  CONSTRAINT "mail_campaigns_gold_check" CHECK ((gold >= 0)),
  CONSTRAINT "mail_campaigns_item_check" CHECK ((num_nonnulls(template_id, item_type, stack_count) = ANY (ARRAY[0, 3]))),
  CONSTRAINT "mail_campaigns_money_check" CHECK ((money >= 0)),
  CONSTRAINT "mail_campaigns_pkey" PRIMARY KEY (id),
  CONSTRAINT "mail_campaigns_reference_key" UNIQUE (reference),
  CONSTRAINT "mail_campaigns_stack_count_check" CHECK ((stack_count > 0))
);

ALTER TABLE "player"."mail_campaigns"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "player"."mail_attachments"
  ADD COLUMN "item_type" integer NOT NULL DEFAULT 1;

ALTER TABLE "player"."mails"
  ADD COLUMN "deleted_at" timestamp WITH time zone;

ALTER TABLE "player"."mails"
  ADD COLUMN "claimed_at" timestamp WITH time zone;

ALTER TABLE "player"."mails"
  ADD COLUMN "campaign_id" bigint;

CREATE OR REPLACE FUNCTION player.claim_mail (
  p_mail_id      bigint,
  p_recipient_id bigint,
  p_items        jsonb
)
  RETURNS TABLE (
    status   text,
    item_ids bigint[]
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_mail "player"."mails";
    v_ids bigint[];
begin
    select * into v_mail from "player"."mails" as "m"
    where "m"."id" = p_mail_id and "m"."recipient_id" = p_recipient_id
    for update;
    if v_mail."id" is null or v_mail."deleted_at" is not null or v_mail."expires_at" <= now() then
        return query select 'gone', null::bigint[];
        return;
    end if;
    if v_mail."attachments_claimed" then
        return query select 'already', null::bigint[];
        return;
    end if;

    if exists (
        select 1
        from (select "a"."template_id", "a"."item_type", "a"."is_bound", sum("a"."stack_count") as "total"
              from "player"."mail_attachments" as "a" where "a"."mail_id" = p_mail_id group by 1, 2, 3) as "want"
        full join (select "r"."template_id", "r"."item_type", "r"."is_bound", sum("r"."stack_count") as "total"
              from jsonb_populate_recordset(null::"player"."character_items", p_items) as "r" group by 1, 2, 3) as "got"
          on "want"."template_id" = "got"."template_id" and "want"."item_type" = "got"."item_type"
         and "want"."is_bound" = "got"."is_bound" and "want"."total" = "got"."total"
        where "want"."template_id" is null or "got"."template_id" is null
    ) then
        raise exception 'mail items do not match' using errcode = 'P0001';
    end if;

    update "player"."mails" set "attachments_claimed" = true, "claimed_at" = now() where "id" = p_mail_id;
    perform set_config('mcgame.reason', 'mail:' || p_mail_id, true);
    if v_mail."money" > 0 or v_mail."gold" > 0 then
        update "player"."character_wallet" as "w"
        set "money" = "w"."money" + v_mail."money", "gold" = "w"."gold" + v_mail."gold"
        where "w"."character_id" = p_recipient_id;
        if not found then
            raise exception 'wallet not found' using errcode = 'P0001';
        end if;
    end if;
    v_ids := "player"."insert_bag_items"(p_recipient_id, p_items);
    return query select 'claimed', v_ids;
end;
$function$;

CREATE OR REPLACE FUNCTION player.create_mail_campaign (
  p_reference     text,
  p_subject       text,
  p_content       text,
  p_money         bigint,
  p_gold          integer,
  p_template_id   integer,
  p_item_type     integer,
  p_stack_count   integer,
  p_is_bound      boolean,
  p_recipient_ids bigint[],
  p_created_by    text
)
  RETURNS TABLE (
    id      bigint,
    created boolean
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_id bigint;
begin
    insert into "player"."mail_campaigns" (
        "reference", "subject", "content", "money", "gold", "template_id", "item_type", "stack_count",
        "is_bound", "recipient_ids", "max_character_id", "created_by"
    )
    values (
        p_reference, p_subject, p_content, p_money, p_gold, p_template_id, p_item_type, p_stack_count,
        p_is_bound, p_recipient_ids, (select coalesce(max("c"."id"), 0) from "player"."characters" as "c"), p_created_by
    )
    on conflict ("reference") do nothing
    returning "mail_campaigns"."id" into v_id;
    if v_id is not null then
        return query select v_id, true;
        return;
    end if;
    return query select "c"."id", false from "player"."mail_campaigns" as "c" where "c"."reference" = p_reference;
end;
$function$;

CREATE OR REPLACE FUNCTION player.delete_mails (
  p_mail_ids     bigint[],
  p_recipient_id bigint
)
  RETURNS SETOF bigint
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    update "player"."mails"
    set "deleted_at" = now()
    where "id" = any (p_mail_ids) and "recipient_id" = p_recipient_id and "deleted_at" is null
    returning "id";
$function$;

CREATE OR REPLACE FUNCTION player.deliver_mail_campaign (
  p_campaign_id bigint,
  p_limit       integer,
  p_days        integer
)
  RETURNS TABLE (
    mail_id      bigint,
    recipient_id bigint,
    finished     boolean
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
#variable_conflict use_column
declare
    v_campaign "player"."mail_campaigns";
    v_targets bigint[];
    v_finished boolean;
    v_mails bigint[];
begin
    select * into v_campaign from "player"."mail_campaigns" as "c" where "c"."id" = p_campaign_id for update;
    if v_campaign."id" is null or v_campaign."finished_at" is not null then
        return query select 0::bigint, 0::bigint, true;
        return;
    end if;

    select coalesce(array_agg("t"."id" order by "t"."id"), '{}') into v_targets
    from (
        select "c"."id" from "player"."characters" as "c"
        where "c"."id" > v_campaign."last_character_id" and "c"."id" <= v_campaign."max_character_id"
          and (v_campaign."recipient_ids" is null or "c"."id" = any (v_campaign."recipient_ids"))
        order by "c"."id"
        limit p_limit
    ) as "t";
    v_finished := cardinality(v_targets) < p_limit;

    with "added" as (
        insert into "player"."mails" (
            "sender_name", "recipient_id", "mail_type", "title", "content", "money", "gold",
            "has_attachments", "expires_at", "campaign_id"
        )
        select 'Hệ thống', "t"."id", 1, v_campaign."subject", v_campaign."content", v_campaign."money", v_campaign."gold",
               v_campaign."template_id" is not null, now() + make_interval(days => p_days), v_campaign."id"
        from unnest(v_targets) as "t"("id")
        on conflict ("campaign_id", "recipient_id") do nothing
        returning "id"
    )
    select coalesce(array_agg("added"."id"), '{}') into v_mails from "added";

    if v_campaign."template_id" is not null then
        insert into "player"."mail_attachments" ("mail_id", "slot_index", "template_id", "item_type", "stack_count", "is_bound")
        select "m"."id", 0, v_campaign."template_id", v_campaign."item_type", v_campaign."stack_count", v_campaign."is_bound"
        from unnest(v_mails) as "m"("id");
    end if;

    update "player"."mail_campaigns" as "c"
    set "sent_count" = "c"."sent_count" + cardinality(v_mails),
        "last_character_id" = coalesce(v_targets[cardinality(v_targets)], "c"."last_character_id"),
        "finished_at" = case when v_finished then now() end
    where "c"."id" = p_campaign_id;

    return query
        select "m"."id", "m"."recipient_id", v_finished from "player"."mails" as "m" where "m"."id" = any (v_mails)
        union all
        select 0::bigint, 0::bigint, v_finished;
end;
$function$;

CREATE OR REPLACE FUNCTION player.insert_bag_items (
  p_character_id bigint,
  p_items        jsonb
)
  RETURNS bigint[]
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    with "source" as (
        select nextval('"player"."character_items_id_seq"') as "new_id", "e"."ordinality", "r".*
        from jsonb_array_elements(p_items) with ordinality as "e"("value", "ordinality")
        cross join lateral jsonb_populate_record(null::"player"."character_items", "e"."value") as "r"
    ), "added" as (
        insert into "player"."character_items" (
            "id", "character_id", "template_id", "item_type", "slot_type", "slot_index", "stack_count", "is_bound",
            "durability", "max_durability", "enchant_level", "star_level", "color_code", "properties"
        )
        select "new_id", p_character_id, "template_id", "item_type", 0, "slot_index", "stack_count", "is_bound",
               "durability", "max_durability", "enchant_level", "star_level", "color_code", coalesce("properties", '{}'::jsonb)
        from "source"
        returning "id"
    )
    select coalesce(array_agg("source"."new_id" order by "source"."ordinality"), '{}'::bigint[])
    from "source" join "added" on "added"."id" = "source"."new_id";
$function$;

CREATE OR REPLACE FUNCTION player.list_mails (
  p_recipient_id bigint,
  p_mail_id      bigint,
  p_limit        integer
)
  RETURNS TABLE (
    id           bigint,
    sender_id    bigint,
    sender_name  text,
    recipient_id bigint,
    subject      text,
    content      text,
    money        bigint,
    gold         bigint,
    claimed      boolean,
    read_at      timestamp with time zone,
    created_at   timestamp with time zone,
    template_id  integer,
    item_type    integer,
    stack_count  integer,
    is_bound     boolean
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "m"."id", coalesce("m"."sender_id", 0), "m"."sender_name"::text, "m"."recipient_id", "m"."title"::text,
           coalesce("m"."content", ''), coalesce("m"."money", 0), coalesce("m"."gold", 0)::bigint,
           coalesce("m"."attachments_claimed", false), "m"."read_at", "m"."created_at",
           coalesce("a"."template_id", 0), coalesce("a"."item_type", 0), coalesce("a"."stack_count", 0),
           coalesce("a"."is_bound", false)
    from "player"."mails" as "m"
    left join "player"."mail_attachments" as "a" on "a"."mail_id" = "m"."id" and "a"."slot_index" = 0
    where "m"."recipient_id" = p_recipient_id
      and (p_mail_id = 0 or "m"."id" = p_mail_id)
      and "m"."deleted_at" is null
      and "m"."expires_at" > now()
    order by "m"."created_at" desc, "m"."id" desc
    limit p_limit;
$function$;

CREATE OR REPLACE FUNCTION player.list_unfinished_mail_campaigns()
  RETURNS SETOF bigint
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "id" from "player"."mail_campaigns" where "finished_at" is null order by "id";
$function$;

CREATE OR REPLACE FUNCTION player.purge_old_mails (
  p_days integer
)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
    if p_days < 30 then
        raise exception 'mails must be kept for at least 30 days';
    end if;
    delete from "player"."mails"
    where coalesce("deleted_at", "expires_at") < now() - make_interval(days => p_days);
end;
$function$;

CREATE OR REPLACE FUNCTION player.read_mail (
  p_mail_id      bigint,
  p_recipient_id bigint,
  p_days         integer
)
  RETURNS timestamp WITH time zone
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    update "player"."mails"
    set "read_at" = coalesce("read_at", now()),
        "is_read" = true,
        "expires_at" = case when "read_at" is null then now() + make_interval(days => p_days) else "expires_at" end
    where "id" = p_mail_id and "recipient_id" = p_recipient_id and "deleted_at" is null and "expires_at" > now()
    returning "read_at";
$function$;

CREATE OR REPLACE FUNCTION player.send_player_mail (
  p_sender_id      bigint,
  p_recipient_name text,
  p_subject        text,
  p_content        text,
  p_mailbox_limit  integer,
  p_daily_limit    integer,
  p_days           integer
)
  RETURNS TABLE (
    status         text,
    mail_id        bigint,
    recipient_id   bigint,
    recipient_name text
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_sender text;
    v_recipient bigint;
    v_name text;
    v_id bigint;
begin
    select "c"."name" into v_sender from "player"."characters" as "c" where "c"."id" = p_sender_id;
    select "c"."id", "c"."name" into v_recipient, v_name
    from "player"."get_character_id_by_name"(p_recipient_name) as "c";
    if v_sender is null or v_recipient is null then
        return query select 'no_recipient', 0::bigint, 0::bigint, ''::text;
        return;
    end if;
    if v_recipient = p_sender_id then
        return query select 'self', 0::bigint, 0::bigint, ''::text;
        return;
    end if;
    if exists (select 1 from "player"."blocks" as "b"
        where "b"."character_id" = v_recipient and "b"."blocked_id" = p_sender_id) then
        return query select 'blocked', 0::bigint, 0::bigint, ''::text;
        return;
    end if;

    perform pg_advisory_xact_lock(hashtextextended('mail_out:' || p_sender_id, 0));
    perform pg_advisory_xact_lock(hashtextextended('mail_in:' || v_recipient, 0));
    if (select count(*) from "player"."mails" as "m"
        where "m"."sender_id" = p_sender_id and "m"."created_at" > now() - interval '1 day') >= p_daily_limit then
        return query select 'daily_limit', 0::bigint, 0::bigint, ''::text;
        return;
    end if;
    if (select count(*) from "player"."mails" as "m"
        where "m"."recipient_id" = v_recipient and "m"."deleted_at" is null
          and "m"."expires_at" > now()) >= p_mailbox_limit then
        return query select 'mailbox_full', 0::bigint, 0::bigint, ''::text;
        return;
    end if;

    insert into "player"."mails" ("sender_id", "sender_name", "recipient_id", "title", "content", "expires_at")
    values (p_sender_id, v_sender, v_recipient, p_subject, p_content, now() + make_interval(days => p_days))
    returning "id" into v_id;
    return query select 'sent', v_id, v_recipient, v_name;
end;
$function$;

ALTER TABLE "player"."mail_attachments"
  ADD CONSTRAINT "mail_attachments_count_check" CHECK ((stack_count > 0));

ALTER TABLE "player"."mails"
  ADD CONSTRAINT "mails_amounts_check" CHECK (((money >= 0) AND (gold >= 0)));

ALTER TABLE "player"."mails"
  ADD CONSTRAINT "mails_campaign_id_fkey" FOREIGN KEY (campaign_id) REFERENCES player.mail_campaigns(id);

CREATE INDEX idx_mails_sender_created ON player.mails USING btree (sender_id, created_at);

CREATE UNIQUE INDEX mail_attachments_one_per_slot ON player.mail_attachments USING btree (mail_id, slot_index);

CREATE UNIQUE INDEX mails_campaign_recipient_key ON player.mails USING btree (campaign_id, recipient_id);

GRANT EXECUTE ON FUNCTION "player"."claim_mail"(bigint, bigint, jsonb) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."claim_mail"(bigint, bigint, jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."claim_mail"(bigint, bigint, jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."create_mail_campaign"(text, text, text, bigint, integer, integer, integer, integer, boolean, bigint[], text) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."create_mail_campaign"(text, text, text, bigint, integer, integer, integer, integer, boolean, bigint[], text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."create_mail_campaign"(text, text, text, bigint, integer, integer, integer, integer, boolean, bigint[], text) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."delete_mails"(bigint[], bigint) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."delete_mails"(bigint[], bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."delete_mails"(bigint[], bigint) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."deliver_mail_campaign"(bigint, integer, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."deliver_mail_campaign"(bigint, integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."deliver_mail_campaign"(bigint, integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."insert_bag_items"(bigint, jsonb) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."insert_bag_items"(bigint, jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."insert_bag_items"(bigint, jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."list_mails"(bigint, bigint, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."list_mails"(bigint, bigint, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."list_mails"(bigint, bigint, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."list_unfinished_mail_campaigns"() TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."list_unfinished_mail_campaigns"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."list_unfinished_mail_campaigns"() TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."purge_old_mails"(integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."purge_old_mails"(integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."purge_old_mails"(integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."read_mail"(bigint, bigint, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."read_mail"(bigint, bigint, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."read_mail"(bigint, bigint, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."send_player_mail"(bigint, text, text, text, integer, integer, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."send_player_mail"(bigint, text, text, text, integer, integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."send_player_mail"(bigint, text, text, text, integer, integer, integer) TO "postgres";

GRANT SELECT, USAGE ON SEQUENCE "player"."mail_campaigns_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."mail_campaigns_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "player"."mail_campaigns_id_seq" TO "postgres";

GRANT INSERT, SELECT, UPDATE ON TABLE "player"."mail_campaigns" TO "game_server";

GRANT SELECT ON TABLE "player"."mail_campaigns" TO "service_role";
