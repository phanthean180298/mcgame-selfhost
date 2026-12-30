SET local check_function_bodies = off;

DROP INDEX "public"."giftcode_redemptions_code_account_key";

ALTER TABLE "public"."game_data_history"
  DROP CONSTRAINT "game_data_history_subject_check";

CREATE TABLE "data"."reward_tables" (
  "key"        text                     NOT NULL,
  "id"         integer                  GENERATED ALWAYS AS IDENTITY NOT NULL,
  "place"      integer                  NOT NULL DEFAULT 0,
  "definition" jsonb                    NOT NULL,
  "defaults"   jsonb                    NOT NULL,
  "state"      jsonb,
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "reward_tables_id_key" UNIQUE (id),
  CONSTRAINT "reward_tables_pkey" PRIMARY KEY (key)
);

ALTER TABLE "data"."reward_tables"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."gift_sets_on" (
  "key"         text                     NOT NULL,
  "switched_by" text                     NOT NULL,
  "switched_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "gift_sets_on_pkey" PRIMARY KEY (key)
);

ALTER TABLE "public"."gift_sets_on"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."gift_sets_on" FROM "anon", "authenticated";

ALTER TABLE "player"."mail_campaigns"
  ADD COLUMN "recalled_at" timestamp WITH time zone;

ALTER TABLE "player"."mail_campaigns"
  ADD COLUMN "recalled_by" text;

ALTER TABLE "public"."giftcode_campaigns"
  ADD COLUMN "limit_by" text NOT NULL DEFAULT 'account'::text;

CREATE OR REPLACE FUNCTION data.edited_reward_tables()
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select coalesce(jsonb_object_agg("key", "state"), '{}'::jsonb) from "data"."reward_tables" where "state" is not null;
$function$;

CREATE OR REPLACE FUNCTION data.publish_reward_tables (
  p_tables jsonb
)
  RETURNS void
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    delete from "data"."reward_tables"
    where "state" is null and "key" not in (select "t"."value" ->> 'key' from jsonb_array_elements(p_tables) as "t");
    insert into "data"."reward_tables" as "r" ("key", "place", "definition", "defaults")
    select "t"."value" ->> 'key', "t"."ordinality"::integer, "t"."value" - 'rows', "t"."value" -> 'rows'
    from jsonb_array_elements(p_tables) with ordinality as "t"
    on conflict ("key") do update set "place" = excluded."place", "definition" = excluded."definition", "defaults" = excluded."defaults"
    where ("r"."place", "r"."definition", "r"."defaults") is distinct from (excluded."place", excluded."definition", excluded."defaults");
$function$;

CREATE OR REPLACE FUNCTION player.redeem_gift_code (
  p_character_id bigint,
  p_code         text,
  p_days         integer
)
  RETURNS TABLE (
    status   text,
    mail_ids bigint[]
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_campaign "public"."giftcode_campaigns";
    v_code "public"."giftcode_codes";
    v_account_id uuid;
    v_money bigint;
    v_gold bigint;
    v_items jsonb;
    v_item jsonb;
    v_mail_id bigint;
    v_mails bigint[] := '{}';
begin
    select "c"."account_id" into v_account_id from "player"."characters" as "c" where "c"."id" = p_character_id;
    if v_account_id is null then
        return query select 'unknown', v_mails;
        return;
    end if;

    select "g".* into v_campaign
    from "public"."giftcode_campaigns" as "g"
    where "g"."id" = (select "c"."campaign_id" from "public"."giftcode_codes" as "c" where "c"."code_norm" = lower(p_code))
    for update;
    select "c".* into v_code from "public"."giftcode_codes" as "c"
    where "c"."code_norm" = lower(p_code) and "c"."campaign_id" = v_campaign."id"
    for update;

    if v_code."id" is null then
        return query select 'unknown', v_mails;
        return;
    end if;
    if v_campaign."status" <> 1 or v_code."status" <> 1
        or v_campaign."starts_at" > now() or v_campaign."ends_at" <= now() then
        return query select 'closed', v_mails;
        return;
    end if;
    if exists (
        select 1 from "public"."giftcode_redemptions" as "r"
        where "r"."code_id" = v_code."id" and case v_campaign."limit_by"
            when 'character' then "r"."character_id" = p_character_id else "r"."account_id" = v_account_id end
    ) or (v_campaign."max_uses_per_player" > 0 and (
        select count(*) from "public"."giftcode_redemptions" as "r"
        where "r"."campaign_id" = v_campaign."id" and case v_campaign."limit_by"
            when 'character' then "r"."character_id" = p_character_id else "r"."account_id" = v_account_id end
    ) >= v_campaign."max_uses_per_player") then
        return query select 'already', v_mails;
        return;
    end if;
    if (v_code."max_uses" > 0 and v_code."redeemed_count" >= v_code."max_uses")
        or (v_campaign."max_total_uses" > 0 and v_campaign."redeemed_count" >= v_campaign."max_total_uses") then
        return query select 'used_up', v_mails;
        return;
    end if;

    select coalesce(sum("r"."amount") filter (where "r"."reward_type" = 'silver'), 0),
           coalesce(sum("r"."amount") filter (where "r"."reward_type" = 'gold'), 0),
           coalesce(jsonb_agg(jsonb_build_object('id', "r"."payload" -> 'item_id', 'count', "r"."amount")
               order by "r"."sort_order", "r"."id") filter (where "r"."reward_type" = 'item'), '[]')
    into v_money, v_gold, v_items
    from "public"."giftcode_rewards" as "r" where "r"."campaign_id" = v_campaign."id";
    if v_money = 0 and v_gold = 0 and v_items = '[]' then
        return query select 'closed', v_mails;
        return;
    end if;
    if v_items = '[]' then
        v_items := '[null]';
    end if;

    insert into "public"."giftcode_redemptions" ("campaign_id", "code_id", "character_id", "account_id", "reward_snapshot")
    values (v_campaign."id", v_code."id", p_character_id, v_account_id,
            jsonb_build_object('money', v_money, 'gold', v_gold, 'items', v_items));
    update "public"."giftcode_codes" as "c"
    set "redeemed_count" = "c"."redeemed_count" + 1, "last_redeemed_at" = now(), "updated_at" = now()
    where "c"."id" = v_code."id";
    update "public"."giftcode_campaigns" as "g"
    set "redeemed_count" = "g"."redeemed_count" + 1, "updated_at" = now()
    where "g"."id" = v_campaign."id";

    for v_item in select "value" from jsonb_array_elements(v_items) loop
        insert into "player"."mails" (
            "sender_name", "recipient_id", "mail_type", "title", "content", "money", "gold", "has_attachments", "expires_at"
        )
        values ('Hệ thống', p_character_id, 1, 'Quà từ mã', v_campaign."name", v_money, v_gold,
                v_item <> 'null'::jsonb, now() + make_interval(days => p_days))
        returning "id" into v_mail_id;
        if v_item <> 'null'::jsonb then
            insert into "player"."mail_attachments" ("mail_id", "slot_index", "template_id", "item_type", "stack_count", "is_bound")
            values (v_mail_id, 0, (v_item ->> 'id')::integer, 1, (v_item ->> 'count')::integer, true);
        end if;
        v_mails := v_mails || v_mail_id;
        v_money := 0;
        v_gold := 0;
    end loop;
    return query select 'redeemed', v_mails;
end;
$function$;

CREATE OR REPLACE FUNCTION public.first_game_data_change (
  p_subject text,
  p_record  integer
)
  RETURNS SETOF public.game_data_history
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select * from "public"."game_data_history" where "subject" = p_subject and "record_id" = p_record order by "id" limit 1;
$function$;

REVOKE ALL ON FUNCTION "public"."first_game_data_change"(text, integer) FROM PUBLIC, "anon", "authenticated";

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
        when 'reward' then (select coalesce("state", "defaults") from "data"."reward_tables" where "id" = p_record)
        when 'plan' then "public"."plan_state"(p_record)
        when 'gathering' then "public"."gathering_state"(p_record)
    end;
$function$;

CREATE OR REPLACE FUNCTION public.list_funnels (
  p_days   integer,
  p_least  integer,
  p_limit  integer,
  p_offset integer
)
  RETURNS TABLE (
    account_id   uuid,
    username     text,
    is_banned    boolean,
    characters   jsonb,
    givers       bigint,
    one_way      bigint,
    same_address bigint,
    transfers    bigint,
    items        bigint,
    pets         bigint,
    money        bigint,
    gold         bigint,
    money_back   bigint,
    gold_back    bigint,
    last_at      timestamp with time zone,
    giver_list   jsonb,
    total        bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    with "moves" as (
        select "f"."account_id" as "giver", "g"."account_id" as "taker", "t"."at", "t"."money", "t"."gold", "t"."pets", "t"."is_sale",
            (select coalesce(sum(("i"."value" ->> 'count')::bigint), 0) from jsonb_array_elements("t"."items") as "i") as "items"
        from "public"."transfers"(now() - make_interval(days => least(greatest(p_days, 1), 180))) as "t"
        join "player"."characters" as "f" on "f"."id" = "t"."from_character" join "player"."characters" as "g" on "g"."id" = "t"."to_character"
        where "f"."account_id" <> "g"."account_id"
    ), "pairs" as (
        select "giver", "taker", count(*) as "n", sum("items") as "items", sum("pets") as "pets", sum("money") as "money", sum("gold") as "gold", max("at") as "last", bool_and("is_sale") as "sold"
        from "moves" group by "giver", "taker"
    ), "judged" as (
        select "p".*, coalesce("b"."money", 0) as "money_back", coalesce("b"."gold", 0) as "gold_back",
            "b"."giver" is null and not "p"."sold" as "one_way", "public"."shares_address"("p"."giver", "p"."taker") as "same"
        from "pairs" as "p" left join "pairs" as "b" on "b"."giver" = "p"."taker" and "b"."taker" = "p"."giver"
    ), "takers" as (
        select "taker", count(*) as "givers", count(*) filter (where "one_way") as "one_way", count(*) filter (where "same") as "same", sum("n") as "n", sum("items") as "items",
            sum("pets") as "pets", sum("money") as "money", sum("gold") as "gold", sum("money_back") as "money_back", sum("gold_back") as "gold_back", max("last") as "last",
            jsonb_agg(jsonb_build_object('account', "giver", 'username', (select "u"."username" from "public"."accounts" as "u" where "u"."id" = "giver"), 'items', "items", 'pets', "pets",
                'money', "money", 'gold', "gold", 'one_way', "one_way", 'same', "same") order by "same" desc, "one_way" desc, "items" desc) as "list"
        from "judged" group by "taker"
        having count(*) filter (where "one_way") >= p_least or bool_or("same" and "one_way")
    )
    select "t"."taker", "a"."username"::text, coalesce("a"."is_banned", false),
        (select coalesce(jsonb_agg(jsonb_build_object('id', "c"."id", 'name', "c"."name") order by "c"."id"), '[]') from "player"."characters" as "c" where "c"."account_id" = "t"."taker"),
        "t"."givers", "t"."one_way", "t"."same", "t"."n"::bigint, "t"."items"::bigint, "t"."pets"::bigint, "t"."money"::bigint, "t"."gold"::bigint, "t"."money_back"::bigint, "t"."gold_back"::bigint, "t"."last", "t"."list", count(*) over ()
    from "takers" as "t" join "public"."accounts" as "a" on "a"."id" = "t"."taker"
    order by "t"."same" desc, "t"."one_way" desc, "t"."last" desc limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$function$;

REVOKE ALL ON FUNCTION "public"."list_funnels"(integer, integer, integer, integer) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.list_gift_code_uses (
  p_campaign bigint,
  p_limit    integer,
  p_offset   integer
)
  RETURNS TABLE (
    id             bigint,
    code           text,
    character_id   bigint,
    character_name text,
    account_id     uuid,
    username       text,
    redeemed_at    timestamp with time zone,
    total          bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "r"."id", "c"."code"::text, "r"."character_id", "p"."name"::text, "r"."account_id", "a"."username"::text, "r"."redeemed_at", count(*) over ()
    from "public"."giftcode_redemptions" as "r" join "public"."giftcode_codes" as "c" on "c"."id" = "r"."code_id"
    left join "player"."characters" as "p" on "p"."id" = "r"."character_id" left join "public"."accounts" as "a" on "a"."id" = "r"."account_id"
    where "r"."campaign_id" = p_campaign order by "r"."id" desc limit least(greatest(p_limit, 1), 500) offset greatest(p_offset, 0);
$function$;

REVOKE ALL ON FUNCTION "public"."list_gift_code_uses"(bigint, integer, integer) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.list_gift_sends (
  p_limit  integer,
  p_offset integer
)
  RETURNS TABLE (
    batch       text,
    subject     text,
    created_by  text,
    created_at  timestamp with time zone,
    is_everyone boolean,
    recipients  bigint[],
    gifts       jsonb,
    sent        bigint,
    claimed     bigint,
    waiting     bigint,
    is_finished boolean,
    recalled_at timestamp with time zone,
    recalled_by text,
    total       bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    with "batches" as (
        select split_part("reference", '#', 1) as "batch", min("id") as "first", count(*) over () as "total"
        from "player"."mail_campaigns" where "created_by" <> 'server' group by 1
        order by min("id") desc limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
    )
    select "b"."batch", "f"."subject"::text, "f"."created_by", "f"."created_at", "f"."recipient_ids" is null, "f"."recipient_ids", "c"."gifts",
        "m"."sent", "m"."claimed", "m"."waiting", "c"."finished", "c"."recalled_at", "c"."recalled_by", "b"."total"
    from "batches" as "b" join "player"."mail_campaigns" as "f" on "f"."id" = "b"."first"
    cross join lateral (
        select array_agg("g"."id") as "ids", bool_and("g"."finished_at" is not null) as "finished", max("g"."recalled_at") as "recalled_at", max("g"."recalled_by") as "recalled_by",
            jsonb_agg(jsonb_build_object('money', "g"."money", 'gold', "g"."gold", 'item', "g"."template_id", 'type', "g"."item_type", 'count', "g"."stack_count",
                'name', case when "g"."item_type" = 2 then (select "t"."name" from "data"."data_tbl_equipt_template" as "t" where "t"."id" = "g"."template_id")
                    else (select "t"."name" from "data"."data_tbl_item_template" as "t" where "t"."id" = "g"."template_id") end) order by "g"."id") as "gifts"
        from "player"."mail_campaigns" as "g" where split_part("g"."reference", '#', 1) = "b"."batch"
    ) as "c"
    cross join lateral (
        select count(*) as "sent", count(*) filter (where "x"."attachments_claimed") as "claimed",
            count(*) filter (where not coalesce("x"."attachments_claimed", false) and "x"."deleted_at" is null) as "waiting"
        from "player"."mails" as "x" where "x"."campaign_id" = any ("c"."ids")
    ) as "m"
    order by "b"."first" desc;
$function$;

REVOKE ALL ON FUNCTION "public"."list_gift_sends"(integer, integer) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.list_plan_codes (
  p_type   integer,
  p_search text,
  p_item   integer,
  p_limit  integer,
  p_offset integer
)
  RETURNS TABLE (
    record     integer,
    code       text,
    rows       bigint,
    total_rate numeric,
    names      text,
    total      bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    with "found" as (
        select "p"."st" from "data"."data_tbl_plan" as "p"
        where "p"."t" = p_type and "p"."t" in (1, 2, 3, 5, 10) and (coalesce(p_search, '') = '' or starts_with("p"."st", p_search))
        group by "p"."st"
        having p_item is null or bool_or("p"."ii" = p_item and "p"."ti" = 29)
    ), "every" as (
        select min("p"."id")::integer as "record", "p"."st", count(*) as "rows", sum("p"."r") as "rate"
        from "data"."data_tbl_plan" as "p" join "found" as "f" on "f"."st" = "p"."st" group by "p"."st"
    ), "page" as (
        select *, count(*) over () as "total" from "every" order by "record" limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
    )
    select "g"."record", "g"."st", "g"."rows", "g"."rate", (
        select string_agg("s"."name", ', ' order by "s"."id") from (
            select "p"."id", "t"."name" from "data"."data_tbl_plan" as "p" join "data"."data_tbl_item_template" as "t" on "t"."id" = "p"."ii"
            where "p"."st" = "g"."st" and "p"."ti" = 29 order by "p"."id" limit 5
        ) as "s"
    ), "g"."total" from "page" as "g" order by "g"."record";
$function$;

REVOKE ALL ON FUNCTION "public"."list_plan_codes"(integer, text, integer, integer, integer) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.list_transfers (
  p_account uuid,
  p_days    integer,
  p_way     text,
  p_limit   integer,
  p_offset  integer
)
  RETURNS TABLE (
    way             text,
    source          bigint,
    at              timestamp with time zone,
    from_character  bigint,
    from_name       text,
    from_account    uuid,
    from_username   text,
    to_character    bigint,
    to_name         text,
    to_account      uuid,
    to_username     text,
    money           bigint,
    gold            bigint,
    items           jsonb,
    pets            integer,
    is_sale         boolean,
    is_same_address boolean,
    total           bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    with "page" as (
        select "t".*, "f"."name"::text as "from_name", "f"."account_id" as "from_account", "g"."name"::text as "to_name", "g"."account_id" as "to_account", count(*) over () as "total"
        from "public"."transfers"(now() - make_interval(days => least(greatest(p_days, 1), 180))) as "t"
        join "player"."characters" as "f" on "f"."id" = "t"."from_character" join "player"."characters" as "g" on "g"."id" = "t"."to_character"
        where (p_account is null or p_account in ("f"."account_id", "g"."account_id")) and (coalesce(p_way, '') = '' or "t"."way" = p_way)
        order by "t"."at" desc, "t"."source" desc limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
    )
    select "p"."way", "p"."source", "p"."at", "p"."from_character", "p"."from_name", "p"."from_account", "a"."username"::text,
        "p"."to_character", "p"."to_name", "p"."to_account", "b"."username"::text, "p"."money", "p"."gold",
        (select coalesce(jsonb_agg("i"."value" || jsonb_build_object('name', case when "i"."value" ->> 'type' = '2'
            then (select "e"."name" from "data"."data_tbl_equipt_template" as "e" where "e"."id" = ("i"."value" ->> 'id')::integer)
            else (select "n"."name" from "data"."data_tbl_item_template" as "n" where "n"."id" = ("i"."value" ->> 'id')::integer) end)), '[]') from jsonb_array_elements("p"."items") as "i"),
        "p"."pets", "p"."is_sale", "p"."from_account" <> "p"."to_account" and "public"."shares_address"("p"."from_account", "p"."to_account"), "p"."total"
    from "page" as "p" join "public"."accounts" as "a" on "a"."id" = "p"."from_account" join "public"."accounts" as "b" on "b"."id" = "p"."to_account"
    order by "p"."at" desc, "p"."source" desc;
$function$;

REVOKE ALL ON FUNCTION "public"."list_transfers"(uuid, integer, text, integer, integer) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.plan_rows_problem (
  p_record integer,
  p_rows   jsonb
)
  RETURNS text
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    with "r" as (
        select * from jsonb_to_recordset(case when jsonb_typeof(p_rows) = 'array' then p_rows else '[]' end)
            as "x" ("id" integer, "table" integer, "item" integer, "count" integer, "rate" numeric, "quality" numeric, "bound" integer)
    ), "old" as (
        select "p".* from "data"."data_tbl_plan" as "p" where "p"."st" = (select "one"."st" from "data"."data_tbl_plan" as "one" where "one"."id" = p_record)
    )
    select case
        when not exists (select 1 from "r" where "id" = p_record) then 'first_row_needed'
        when (select count(*) from "r") > 300 then 'too_many'
        when exists (select 1 from "r" where "id" is not null group by "id" having count(*) > 1)
          or exists (select 1 from "r" where "id" is not null and "id" not in (select "id" from "old") and (
                exists (select 1 from "data"."data_tbl_plan" as "p" where "p"."id" = "r"."id")
                or not exists (select 1 from "public"."game_data_history" as "h" cross join jsonb_array_elements("h"."before") as "b"
                    where "h"."subject" = 'plan' and "h"."record_id" = p_record and ("b"."value" ->> 'id')::integer = "r"."id"))) then 'invalid'
        when exists (select 1 from "r" where "count" is null or "count" not between 0 and 9999 or "rate" is null or "rate" not between 0 and 1000
            or "quality" is null or "quality" not between -1 and 25 or "bound" is null or "bound" not between 0 and 1) then 'invalid'
        when exists (
            select 1 from "r" left join "old" as "o" on "o"."id" = "r"."id"
            where ("o"."id" is null or ("o"."ti", "o"."ii") is distinct from ("r"."table"::numeric, "r"."item"::numeric))
              and (("r"."table" in (12, 19, 29)) is not true
                or ("r"."table" = 29 and not exists (select 1 from "data"."data_tbl_item_template" as "t" where "t"."id" = "r"."item"))
                or ("r"."table" = 19 and not exists (select 1 from "data"."data_tbl_equipt_template" as "t" where "t"."id" = "r"."item"))
                or ("r"."table" = 12 and not exists (select 1 from "data"."data_tbl_creature" as "t" where "t"."id" = "r"."item")))) then 'unknown_award'
        when not exists (select 1 from "r" where "rate" > 0 and "count" > 0) then 'never_opens'
    end;
$function$;

REVOKE ALL ON FUNCTION "public"."plan_rows_problem"(integer, jsonb) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.plan_state (
  p_record integer
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select jsonb_agg(jsonb_build_object('id', "p"."id", 'table', "p"."ti", 'item', "p"."ii", 'count', "p"."n", 'rate', "p"."r", 'quality', "p"."q", 'bound', "p"."b") order by "p"."id")
    from "data"."data_tbl_plan" as "p"
    where "p"."st" = (select "one"."st" from "data"."data_tbl_plan" as "one" where "one"."id" = p_record and "one"."t" in (1, 2, 3, 5, 10))
    having min("p"."id") = p_record;
$function$;

REVOKE ALL ON FUNCTION "public"."plan_state"(integer) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.recall_gift (
  p_batch      text,
  p_recipients bigint[],
  p_actor      text
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_ids bigint[];
    v_open boolean;
    v_taken bigint;
    v_claimed bigint;
begin
    select array_agg("c"."id"), bool_or("c"."finished_at" is null) into v_ids, v_open from (
        select "id", "finished_at" from "player"."mail_campaigns"
        where split_part("reference", '#', 1) = p_batch and "created_by" <> 'server' order by "id" for update
    ) as "c";
    if v_ids is null then
        return jsonb_build_object('status', 'unknown');
    end if;
    if p_recipients is not null and v_open then
        return jsonb_build_object('status', 'sending');
    end if;
    if p_recipients is null then
        update "player"."mail_campaigns" set "finished_at" = coalesce("finished_at", now()), "recalled_at" = now(), "recalled_by" = p_actor where "id" = any (v_ids);
    end if;
    with "gone" as (
        update "player"."mails" set "deleted_at" = now()
        where "campaign_id" = any (v_ids) and not coalesce("attachments_claimed", false) and "deleted_at" is null
          and (p_recipients is null or "recipient_id" = any (p_recipients))
        returning 1
    )
    select count(*) into v_taken from "gone";
    select count(*) into v_claimed from "player"."mails"
    where "campaign_id" = any (v_ids) and "attachments_claimed" and (p_recipients is null or "recipient_id" = any (p_recipients));
    return jsonb_build_object('status', 'recalled', 'taken', v_taken, 'claimed', v_claimed);
end;
$function$;

REVOKE ALL ON FUNCTION "public"."recall_gift"(text, bigint[], text) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.reward_rows_problem (
  p_record integer,
  p_rows   jsonb
)
  RETURNS text
  LANGUAGE plpgsql
  STABLE
  SET search_path TO ''
  AS $function$
declare
    v_definition jsonb;
    v_fields jsonb;
begin
    select "definition", "definition" -> 'fields' into v_definition, v_fields from "data"."reward_tables" where "id" = p_record;
    if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) > 500 then
        return 'invalid';
    end if;
    if jsonb_typeof(v_definition -> 'labels') = 'array' and jsonb_array_length(v_definition -> 'labels') > 0
        and jsonb_array_length(p_rows) <> jsonb_array_length(v_definition -> 'labels') then
        return 'wrong_rows';
    end if;
    if exists (select 1 from jsonb_array_elements(p_rows) as "r" where jsonb_typeof("r"."value") <> 'object') then
        return 'invalid';
    end if;
    if exists (
        select 1 from jsonb_array_elements(p_rows) as "r"
        where (select count(*) from jsonb_object_keys("r"."value")) <> jsonb_array_length(v_fields)
           or exists (select 1 from jsonb_array_elements(v_fields) as "f" where jsonb_typeof("r"."value" -> ("f"."value" ->> 'key')) is distinct from 'number')
    ) then
        return 'invalid';
    end if;
    if exists (
        select 1 from jsonb_array_elements(p_rows) as "r" cross join jsonb_array_elements(v_fields) as "f"
        cross join lateral (select ("r"."value" ->> ("f"."value" ->> 'key'))::numeric as "n") as "c"
        where "c"."n" not between ("f"."value" ->> 'low')::numeric and ("f"."value" ->> 'high')::numeric
           or (("f"."value" ->> 'whole')::boolean and mod("c"."n", 1) <> 0)
    ) then
        return 'invalid';
    end if;
    if exists (
        select 1 from jsonb_array_elements(p_rows) as "r" cross join jsonb_array_elements(v_fields) as "f"
        cross join lateral (select ("r"."value" ->> ("f"."value" ->> 'key'))::numeric as "n") as "c"
        where "c"."n" > 0 and case "f"."value" ->> 'kind'
            when 'item' then not exists (select 1 from "data"."data_tbl_item_template" as "t" where "t"."id" = "c"."n")
            when 'medal' then not exists (select 1 from "data"."data_tbl_medal" as "t" where "t"."id" = "c"."n")
            when 'title' then not exists (select 1 from "data"."data_tbl_title" as "t" where "t"."id" = "c"."n")
            else false end
    ) then
        return 'unknown_award';
    end if;
    return null;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."reward_rows_problem"(integer, jsonb) FROM PUBLIC, "anon", "authenticated";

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
    elsif p_subject = 'reward' then
        v_problem := "public"."reward_rows_problem"(p_record, p_state);
        if v_problem is not null then
            return jsonb_build_object('status', v_problem);
        end if;
    elsif p_subject = 'plan' then
        v_problem := "public"."plan_rows_problem"(p_record, p_state);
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

CREATE OR REPLACE FUNCTION public.shares_address (
  p_one   uuid,
  p_other uuid
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select exists (
        select 1 from "public"."login_history" as "a" join "public"."login_history" as "b" on "b"."ip_address" = "a"."ip_address"
        where "a"."account_id" = p_one and "b"."account_id" = p_other and "a"."was_successful" and "b"."was_successful"
          and "a"."login_at" > now() - interval '30 days' and "b"."login_at" > now() - interval '30 days'
          and "public"."is_public_address"("a"."ip_address") and host("a"."ip_address") not in (select "public"."passed_addresses"()));
$function$;

REVOKE ALL ON FUNCTION "public"."shares_address"(uuid, uuid) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.transfers (
  p_since timestamp with time zone
)
  RETURNS TABLE (
    way            text,
    source         bigint,
    at             timestamp with time zone,
    from_character bigint,
    to_character   bigint,
    money          bigint,
    gold           bigint,
    items          jsonb,
    pets           integer,
    is_sale        boolean
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    with "sides" as (
        select "t"."id", "t"."created_at", "s".*
        from "player"."trade_logs" as "t"
        cross join lateral (values
            ("t"."character1_id", "t"."character2_id", ("t"."money_exchanged" ->> 'money1')::bigint, ("t"."money_exchanged" ->> 'gold1')::bigint,
                coalesce("t"."items_exchanged" -> 'from1', '[]'), jsonb_array_length(coalesce("t"."items_exchanged" -> 'pets1', '[]'))),
            ("t"."character2_id", "t"."character1_id", ("t"."money_exchanged" ->> 'money2')::bigint, ("t"."money_exchanged" ->> 'gold2')::bigint,
                coalesce("t"."items_exchanged" -> 'from2', '[]'), jsonb_array_length(coalesce("t"."items_exchanged" -> 'pets2', '[]')))
        ) as "s" ("from_character", "to_character", "money", "gold", "items", "pets")
        where "t"."created_at" >= p_since
    )
    select 'trade', "id", "created_at", "from_character", "to_character", coalesce("money", 0), coalesce("gold", 0),
        (select coalesce(jsonb_agg(jsonb_build_object('id', "i"."value" -> 'template_id', 'count', "i"."value" -> 'stack_count', 'type', coalesce("i"."value" -> 'item_type', to_jsonb((
                select "c"."item_type" from "player"."character_items" as "c" where "c"."id" = ("i"."value" ->> 'id')::bigint))))), '[]')
            from jsonb_array_elements("sides"."items") as "i"), "pets", false
    from "sides" where coalesce("money", 0) > 0 or coalesce("gold", 0) > 0 or "items" <> '[]' or "pets" > 0
    union all
    select 'mail', "m"."id", "m"."claimed_at", "m"."sender_id", "m"."recipient_id", coalesce("m"."money", 0), coalesce("m"."gold", 0)::bigint,
        (select coalesce(jsonb_agg(jsonb_build_object('id', "a"."template_id", 'count', "a"."stack_count", 'type', "a"."item_type")), '[]')
            from "player"."mail_attachments" as "a" where "a"."mail_id" = "m"."id"),
        ("m"."pet" is not null)::integer, "m"."cod_money" > 0 or "m"."cod_gold" > 0
    from "player"."mails" as "m"
    where "m"."claimed_at" >= p_since and "m"."attachments_claimed" and "m"."sender_id" is not null and "m"."returned_from" is null and "m"."sender_id" <> "m"."recipient_id"
      and (coalesce("m"."money", 0) > 0 or coalesce("m"."gold", 0) > 0 or "m"."pet" is not null or exists (select 1 from "player"."mail_attachments" as "a" where "a"."mail_id" = "m"."id"));
$function$;

REVOKE ALL ON FUNCTION "public"."transfers"(timestamp WITH time zone) FROM PUBLIC, "anon", "authenticated";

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
    elsif p_subject = 'reward' then
        update "data"."reward_tables" set "state" = nullif(p_state, "defaults"), "updated_at" = now() where "id" = p_record;
    elsif p_subject = 'plan' then
        perform "public"."write_plan"(p_record, p_state);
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

CREATE OR REPLACE FUNCTION public.write_plan (
  p_record integer,
  p_rows   jsonb
)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_first "data"."data_tbl_plan";
begin
    lock table "data"."data_tbl_plan" in share row exclusive mode;
    select * into v_first from "data"."data_tbl_plan" where "id" = p_record;
    delete from "data"."data_tbl_plan" where "st" = v_first."st" and "id" not in (
        select ("r"."value" ->> 'id')::integer from jsonb_array_elements(p_rows) as "r" where "r"."value" ->> 'id' is not null);
    update "data"."data_tbl_plan" as "p"
    set "ti" = "r"."table", "ii" = "r"."item", "n" = "r"."count", "r" = "r"."rate", "q" = "r"."quality", "b" = "r"."bound"
    from jsonb_to_recordset(p_rows) as "r" ("id" integer, "table" numeric, "item" numeric, "count" numeric, "rate" numeric, "quality" numeric, "bound" numeric)
    where "p"."id" = "r"."id" and "p"."st" = v_first."st";
    insert into "data"."data_tbl_plan" ("id", "b", "ii", "n", "p", "q", "qid", "r", "st", "t", "ti")
    select coalesce("r"."id", "top"."id" + row_number() over (order by "r"."id" nulls first, "r"."place")), "r"."bound", "r"."item", "r"."count", v_first."p", "r"."quality", v_first."qid", "r"."rate", v_first."st", v_first."t", "r"."table"
    from (
        select greatest((select max("id") from "data"."data_tbl_plan"), (
            select max(("b"."value" ->> 'id')::integer) from "public"."game_data_history" as "h" cross join jsonb_array_elements("h"."before" || "h"."after") as "b" where "h"."subject" = 'plan')) as "id"
    ) as "top",
    rows from (jsonb_to_recordset(p_rows) as (
        "id" integer, "table" numeric, "item" numeric, "count" numeric, "rate" numeric, "quality" numeric, "bound" numeric
    )) with ordinality as "r" ("id", "table", "item", "count", "rate", "quality", "bound", "place")
    where "r"."id" is null or not exists (select 1 from "data"."data_tbl_plan" as "p" where "p"."id" = "r"."id");
end;
$function$;

REVOKE ALL ON FUNCTION "public"."write_plan"(integer, jsonb) FROM PUBLIC, "anon", "authenticated";

ALTER TABLE "public"."game_data_history"
  ADD CONSTRAINT "game_data_history_subject_check"
    CHECK ((subject = ANY (ARRAY['bag'::text, 'item'::text, 'gear'::text, 'slot'::text, 'loot'::text, 'boss_loot'::text, 'gathering'::text, 'reward'::text, 'plan'::text])));

ALTER TABLE "public"."giftcode_campaigns"
  ADD CONSTRAINT "giftcode_campaigns_limit_by_check" CHECK ((limit_by = ANY (ARRAY['account'::text, 'character'::text])));

CREATE INDEX idx_data_tbl_plan_code ON data.data_tbl_plan USING btree (st);

CREATE INDEX idx_data_tbl_plan_item ON data.data_tbl_plan USING btree (ii);

CREATE INDEX idx_mail_campaigns_batch ON player.mail_campaigns USING btree (split_part(reference, '#'::text, 1));

CREATE INDEX idx_giftcode_redemptions_code_account ON public.giftcode_redemptions USING btree (code_id, account_id);

CREATE TRIGGER trg_plan_notify
  AFTER INSERT OR DELETE OR UPDATE ON data.data_tbl_plan
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.notify_table_change();

CREATE TRIGGER trg_reward_tables_notify
  AFTER UPDATE OF state ON data.reward_tables
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.notify_table_change();

REVOKE ALL ON FUNCTION "data"."edited_reward_tables"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "data"."edited_reward_tables"() TO "game_server";

REVOKE ALL ON FUNCTION "data"."edited_reward_tables"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "data"."edited_reward_tables"() TO "postgres";

REVOKE ALL ON FUNCTION "data"."publish_reward_tables"(jsonb) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "data"."publish_reward_tables"(jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "data"."publish_reward_tables"(jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "data"."publish_reward_tables"(jsonb) TO "postgres";

REVOKE ALL ON FUNCTION "public"."first_game_data_change"(text, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."first_game_data_change"(text, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."first_game_data_change"(text, integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."list_funnels"(integer, integer, integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_funnels"(integer, integer, integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_funnels"(integer, integer, integer, integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."list_gift_code_uses"(bigint, integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_gift_code_uses"(bigint, integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_gift_code_uses"(bigint, integer, integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."list_gift_sends"(integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_gift_sends"(integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_gift_sends"(integer, integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."list_plan_codes"(integer, text, integer, integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_plan_codes"(integer, text, integer, integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_plan_codes"(integer, text, integer, integer, integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."list_transfers"(uuid, integer, text, integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_transfers"(uuid, integer, text, integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_transfers"(uuid, integer, text, integer, integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."passed_addresses"() FROM "service_role";

GRANT EXECUTE ON FUNCTION "public"."passed_addresses"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."plan_rows_problem"(integer, jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."plan_rows_problem"(integer, jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."plan_rows_problem"(integer, jsonb) TO "service_role";

REVOKE ALL ON FUNCTION "public"."plan_state"(integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."plan_state"(integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."plan_state"(integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."recall_gift"(text, bigint[], text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."recall_gift"(text, bigint[], text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."recall_gift"(text, bigint[], text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."reward_rows_problem"(integer, jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."reward_rows_problem"(integer, jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."reward_rows_problem"(integer, jsonb) TO "service_role";

REVOKE ALL ON FUNCTION "public"."shares_address"(uuid, uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."shares_address"(uuid, uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."shares_address"(uuid, uuid) TO "service_role";

REVOKE ALL ON FUNCTION "public"."transfers"(timestamp WITH time zone) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."transfers"(timestamp WITH time zone) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."transfers"(timestamp WITH time zone) TO "service_role";

REVOKE ALL ON FUNCTION "public"."write_plan"(integer, jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."write_plan"(integer, jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."write_plan"(integer, jsonb) TO "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "data"."reward_tables" TO "game_server";

REVOKE ALL ON TABLE "data"."reward_tables" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "data"."reward_tables" TO "postgres";

GRANT SELECT, UPDATE ON TABLE "data"."reward_tables" TO "service_role";

REVOKE ALL ON TABLE "player"."character_activity_states" FROM "service_role";

GRANT SELECT ON TABLE "player"."character_activity_states" TO "service_role";

REVOKE ALL ON TABLE "player"."mail_campaigns" FROM "service_role";

GRANT SELECT, UPDATE ON TABLE "player"."mail_campaigns" TO "service_role";

REVOKE ALL ON TABLE "public"."gift_sets_on" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."gift_sets_on" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."gift_sets_on" TO "service_role";

REVOKE ALL ON TABLE "public"."gift_sets_on" FROM "game_server";

REVOKE ALL ON FUNCTION
  "public"."first_game_data_change"(text, integer),
  "public"."list_funnels"(integer, integer, integer, integer),
  "public"."list_gift_code_uses"(bigint, integer, integer),
  "public"."list_gift_sends"(integer, integer),
  "public"."list_plan_codes"(integer, text, integer, integer, integer),
  "public"."list_transfers"(uuid, integer, text, integer, integer),
  "public"."plan_rows_problem"(integer, jsonb),
  "public"."plan_state"(integer),
  "public"."recall_gift"(text, bigint[], text),
  "public"."reward_rows_problem"(integer, jsonb),
  "public"."shares_address"(uuid, uuid),
  "public"."transfers"(timestamp WITH time zone),
  "public"."write_plan"(integer, jsonb)
FROM "game_server";
