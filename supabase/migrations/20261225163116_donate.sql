SET local check_function_bodies = off;

CREATE TABLE "public"."coin_exchanges" (
  "id"           bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "account_id"   uuid                     NOT NULL,
  "character_id" bigint                   NOT NULL,
  "coin"         bigint                   NOT NULL,
  "gold"         bigint                   NOT NULL,
  "request"      text                     NOT NULL,
  "created_at"   timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "coin_exchanges_coin_check" CHECK ((coin > 0)),
  CONSTRAINT "coin_exchanges_gold_check" CHECK ((gold > 0)),
  CONSTRAINT "coin_exchanges_once" UNIQUE (account_id, request),
  CONSTRAINT "coin_exchanges_pkey" PRIMARY KEY (id),
  CONSTRAINT "coin_exchanges_request_check" CHECK (((length(request) >= 8) AND (length(request) <= 64)))
);

ALTER TABLE "public"."coin_exchanges"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."coin_exchanges" FROM "anon", "authenticated";

CREATE TABLE "public"."coin_milestone_claims" (
  "milestone_id" bigint                   NOT NULL,
  "account_id"   uuid                     NOT NULL,
  "character_id" bigint                   NOT NULL,
  "gift"         jsonb                    NOT NULL,
  "mail_ids"     bigint[]                 NOT NULL,
  "claimed_at"   timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "coin_milestone_claims_pkey" PRIMARY KEY (milestone_id, account_id)
);

ALTER TABLE "public"."coin_milestone_claims"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."coin_milestone_claims" FROM "anon", "authenticated";

CREATE TABLE "public"."coin_milestones" (
  "id"          bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "coin_needed" bigint                   NOT NULL,
  "name"        text                     NOT NULL,
  "money"       bigint                   NOT NULL DEFAULT 0,
  "gold"        integer                  NOT NULL DEFAULT 0,
  "items"       jsonb                    NOT NULL DEFAULT '[]'::jsonb,
  "is_enabled"  boolean                  NOT NULL DEFAULT false,
  "updated_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "coin_milestones_coin_needed_check" CHECK (((coin_needed >= 1) AND (coin_needed <= 1000000000))),
  CONSTRAINT "coin_milestones_coin_needed_key" UNIQUE (coin_needed),
  CONSTRAINT "coin_milestones_gold_check" CHECK (((gold >= 0) AND (gold <= 1000000))),
  CONSTRAINT "coin_milestones_items_check" CHECK (((jsonb_typeof(items) = 'array'::text) AND (jsonb_array_length(items) <= 10))),
  CONSTRAINT "coin_milestones_money_check" CHECK (((money >= 0) AND (money <= 1000000000))),
  CONSTRAINT "coin_milestones_name_check" CHECK (((length(name) >= 1) AND (length(name) <= 100))),
  CONSTRAINT "coin_milestones_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."coin_milestones"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."coin_milestones" FROM "anon", "authenticated";

CREATE TABLE "public"."donate_accounts" (
  "account_id"     uuid                     NOT NULL,
  "donate"         bigint                   NOT NULL DEFAULT 0,
  "coin"           bigint                   NOT NULL DEFAULT 0,
  "coin_exchanged" bigint                   NOT NULL DEFAULT 0,
  "donate_owed"    bigint                   NOT NULL DEFAULT 0,
  "coin_owed"      bigint                   NOT NULL DEFAULT 0,
  "updated_at"     timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "donate_accounts_coin_check" CHECK ((coin >= 0)),
  CONSTRAINT "donate_accounts_coin_exchanged_check" CHECK ((coin_exchanged >= 0)),
  CONSTRAINT "donate_accounts_coin_owed_check" CHECK ((coin_owed >= 0)),
  CONSTRAINT "donate_accounts_donate_check" CHECK ((donate >= 0)),
  CONSTRAINT "donate_accounts_donate_owed_check" CHECK ((donate_owed >= 0)),
  CONSTRAINT "donate_accounts_pkey" PRIMARY KEY (account_id)
);

ALTER TABLE "public"."donate_accounts"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."donate_accounts" FROM "anon", "authenticated";

CREATE TABLE "public"."donate_goods" (
  "id"            bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "template_id"   integer                  NOT NULL,
  "item_type"     integer                  NOT NULL,
  "stack_count"   integer                  NOT NULL DEFAULT 1,
  "is_bound"      boolean                  NOT NULL DEFAULT true,
  "price"         bigint                   NOT NULL,
  "account_limit" integer                  NOT NULL DEFAULT 0,
  "starts_at"     timestamp with time zone,
  "ends_at"       timestamp with time zone,
  "sort_order"    integer                  NOT NULL DEFAULT 0,
  "is_enabled"    boolean                  NOT NULL DEFAULT false,
  "updated_at"    timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "donate_goods_account_limit_check" CHECK ((account_limit >= 0)),
  CONSTRAINT "donate_goods_check" CHECK ((ends_at > starts_at)),
  CONSTRAINT "donate_goods_item_type_check" CHECK ((item_type = ANY (ARRAY[1, 2]))),
  CONSTRAINT "donate_goods_pkey" PRIMARY KEY (id),
  CONSTRAINT "donate_goods_price_check" CHECK (((price >= 1) AND (price <= 1000000000))),
  CONSTRAINT "donate_goods_stack_count_check" CHECK (((stack_count >= 1) AND (stack_count <= 999))),
  CONSTRAINT "donate_goods_template_id_check" CHECK ((template_id > 0))
);

ALTER TABLE "public"."donate_goods"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."donate_goods" FROM "anon", "authenticated";

CREATE TABLE "public"."donate_ledger" (
  "id"           bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "account_id"   uuid                     NOT NULL,
  "character_id" bigint,
  "asset"        text                     NOT NULL,
  "amount"       bigint                   NOT NULL,
  "balance"      bigint                   NOT NULL,
  "reason"       text                     NOT NULL,
  "reference"    text                     NOT NULL,
  "created_at"   timestamp with time zone NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT "donate_ledger_amount_check" CHECK ((amount <> 0)),
  CONSTRAINT "donate_ledger_asset_check" CHECK ((asset = ANY (ARRAY['donate'::text, 'coin'::text, 'coin_exchanged'::text, 'donate_owed'::text, 'coin_owed'::text]))),
  CONSTRAINT "donate_ledger_balance_check" CHECK ((balance >= 0)),
  CONSTRAINT "donate_ledger_once" UNIQUE (reference, asset),
  CONSTRAINT "donate_ledger_pkey" PRIMARY KEY (id),
  CONSTRAINT "donate_ledger_reason_check" CHECK ((reason = ANY (ARRAY['order'::text, 'reverse'::text, 'exchange'::text, 'purchase'::text])))
);

ALTER TABLE "public"."donate_ledger"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."donate_ledger" FROM "anon", "authenticated";

CREATE TABLE "public"."donate_orders" (
  "id"               bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "account_id"       uuid                     NOT NULL,
  "amount_vnd"       bigint                   NOT NULL,
  "donate"           bigint                   NOT NULL,
  "coin"             bigint                   NOT NULL,
  "channel"          text                     NOT NULL,
  "transaction_code" text                     NOT NULL,
  "note"             text                     NOT NULL DEFAULT ''::text,
  "created_by"       text                     NOT NULL,
  "created_at"       timestamp with time zone NOT NULL DEFAULT now(),
  "reversed_at"      timestamp with time zone,
  "reversed_by"      text,
  "reverse_reason"   text,
  CONSTRAINT "donate_orders_amount_vnd_check" CHECK ((((amount_vnd >= 1000) AND (amount_vnd <= 100000000)) AND ((amount_vnd % (1000)::bigint) = 0))),
  CONSTRAINT "donate_orders_channel_check" CHECK ((channel = ANY (ARRAY['bank'::text, 'momo'::text, 'zalopay'::text, 'cash'::text, 'test'::text, 'other'::text]))),
  CONSTRAINT "donate_orders_coin_check" CHECK ((coin > 0)),
  CONSTRAINT "donate_orders_donate_check" CHECK ((donate > 0)),
  CONSTRAINT "donate_orders_note_check" CHECK ((length(note) <= 500)),
  CONSTRAINT "donate_orders_pkey" PRIMARY KEY (id),
  CONSTRAINT "donate_orders_transaction_code_check" CHECK (((length(transaction_code) >= 3) AND (length(transaction_code) <= 100)))
);

ALTER TABLE "public"."donate_orders"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."donate_orders" FROM "anon", "authenticated";

CREATE TABLE "public"."donate_purchases" (
  "id"           bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "account_id"   uuid                     NOT NULL,
  "character_id" bigint                   NOT NULL,
  "good_id"      bigint                   NOT NULL,
  "quantity"     integer                  NOT NULL,
  "price"        bigint                   NOT NULL,
  "template_id"  integer                  NOT NULL,
  "item_type"    integer                  NOT NULL,
  "item_count"   bigint                   NOT NULL,
  "request"      text                     NOT NULL,
  "created_at"   timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "donate_purchases_once" UNIQUE (account_id, request),
  CONSTRAINT "donate_purchases_pkey" PRIMARY KEY (id),
  CONSTRAINT "donate_purchases_quantity_check" CHECK (((quantity >= 1) AND (quantity <= 99))),
  CONSTRAINT "donate_purchases_request_check" CHECK (((length(request) >= 8) AND (length(request) <= 64)))
);

ALTER TABLE "public"."donate_purchases"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."donate_purchases" FROM "anon", "authenticated";

CREATE OR REPLACE FUNCTION player.buy_donate_good (
  p_character_id bigint,
  p_good_id      bigint,
  p_quantity     integer,
  p_price        bigint,
  p_request      text,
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
    v_account uuid;
    v "public"."donate_accounts";
    v_good "public"."donate_goods";
    v_id bigint;
begin
    if not "public"."donate_enabled"() then
        return query select 'off', null::bigint[];
        return;
    end if;
    if p_quantity is null or p_quantity not between 1 and 99 then
        raise exception 'quantity is not valid' using errcode = 'P0001';
    end if;
    select "c"."account_id" into v_account from "player"."characters" as "c" where "c"."id" = p_character_id;
    if v_account is null then
        raise exception 'character not found' using errcode = 'P0001';
    end if;
    v := "public"."lock_donate_account"(v_account);
    if exists (select 1 from "public"."donate_purchases" as "p" where "p"."account_id" = v_account and "p"."request" = p_request) then
        return query select 'repeated', null::bigint[];
        return;
    end if;
    select * into v_good from "public"."donate_goods" as "g" where "g"."id" = p_good_id for share;
    if v_good."id" is null or not v_good."is_enabled" or v_good."starts_at" > now() or v_good."ends_at" <= now() then
        return query select 'closed', null::bigint[];
        return;
    end if;
    if p_price is distinct from v_good."price" then
        return query select 'changed', null::bigint[];
        return;
    end if;
    if v_good."account_limit" > 0 and p_quantity + (
        select coalesce(sum("p"."quantity"), 0) from "public"."donate_purchases" as "p"
        where "p"."good_id" = p_good_id and "p"."account_id" = v_account
    ) > v_good."account_limit" then
        return query select 'limit', null::bigint[];
        return;
    end if;
    if v."donate" < v_good."price" * p_quantity then
        return query select 'not_enough', null::bigint[];
        return;
    end if;
    if (select count(*) = 0 or bool_or("r"."template_id" <> v_good."template_id" or "r"."item_type" <> v_good."item_type"
                or "r"."is_bound" <> v_good."is_bound" or "r"."stack_count" <= 0)
            or sum("r"."stack_count") <> v_good."stack_count"::bigint * p_quantity
        from jsonb_populate_recordset(null::"player"."character_items", p_items) as "r") is distinct from false then
        return query select 'changed', null::bigint[];
        return;
    end if;
    insert into "public"."donate_purchases" ("account_id", "character_id", "good_id", "quantity", "price", "template_id", "item_type", "item_count", "request")
    values (v_account, p_character_id, p_good_id, p_quantity, v_good."price" * p_quantity, v_good."template_id", v_good."item_type",
            v_good."stack_count"::bigint * p_quantity, p_request)
    returning "id" into v_id;
    perform "public"."move_donate"(v_account, p_character_id, 'donate', -v_good."price" * p_quantity, 'purchase', 'purchase:' || v_id);
    perform set_config('mcgame.reason', 'donate:' || v_id, true);
    return query select 'done', "player"."insert_bag_items"(p_character_id, p_items);
end;
$function$;

CREATE OR REPLACE FUNCTION player.claim_coin_milestone (
  p_character_id bigint,
  p_milestone_id bigint,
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
    v_account uuid;
    v "public"."donate_accounts";
    v_stone "public"."coin_milestones";
    v_items jsonb;
    v_item jsonb;
    v_money bigint;
    v_gold integer;
    v_mail bigint;
    v_mails bigint[] := '{}';
begin
    if not "public"."donate_enabled"() then
        return query select 'off', v_mails;
        return;
    end if;
    select "c"."account_id" into v_account from "player"."characters" as "c" where "c"."id" = p_character_id;
    if v_account is null then
        raise exception 'character not found' using errcode = 'P0001';
    end if;
    v := "public"."lock_donate_account"(v_account);
    if exists (select 1 from "public"."coin_milestone_claims" as "m" where "m"."milestone_id" = p_milestone_id and "m"."account_id" = v_account) then
        return query select 'already', v_mails;
        return;
    end if;
    select * into v_stone from "public"."coin_milestones" as "m" where "m"."id" = p_milestone_id for share;
    v_items := v_stone."items";
    v_money := v_stone."money";
    v_gold := v_stone."gold";
    if v_stone."id" is null or not v_stone."is_enabled" or (v_items = '[]' and v_money = 0 and v_gold = 0) then
        return query select 'closed', v_mails;
        return;
    end if;
    if v."coin_exchanged" < v_stone."coin_needed" then
        return query select 'not_reached', v_mails;
        return;
    end if;
    if v_items = '[]' then
        v_items := '[null]';
    end if;
    for v_item in select "value" from jsonb_array_elements(v_items) loop
        insert into "player"."mails" ("sender_name", "recipient_id", "mail_type", "title", "content", "money", "gold", "has_attachments", "expires_at")
        values ('Hệ thống', p_character_id, 1, 'Quà mốc quy đổi', v_stone."name", v_money, v_gold, v_item <> 'null'::jsonb,
                now() + make_interval(days => p_days))
        returning "id" into v_mail;
        if v_item <> 'null'::jsonb then
            insert into "player"."mail_attachments" ("mail_id", "slot_index", "template_id", "item_type", "stack_count", "is_bound")
            values (v_mail, 0, (v_item ->> 'id')::integer, (v_item ->> 'type')::integer, (v_item ->> 'count')::integer, (v_item ->> 'bound')::boolean);
        end if;
        v_mails := v_mails || v_mail;
        v_money := 0;
        v_gold := 0;
    end loop;
    insert into "public"."coin_milestone_claims" ("milestone_id", "account_id", "character_id", "gift", "mail_ids")
    values (p_milestone_id, v_account, p_character_id,
            jsonb_build_object('money', v_stone."money", 'gold', v_stone."gold", 'items', v_stone."items"), v_mails);
    return query select 'claimed', v_mails;
end;
$function$;

CREATE OR REPLACE FUNCTION player.donate_history (
  p_character_id bigint,
  p_limit        integer
)
  RETURNS TABLE (
    asset      text,
    amount     bigint,
    balance    bigint,
    reason     text,
    created_at timestamp with time zone
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "l"."asset", "l"."amount", "l"."balance", "l"."reason", "l"."created_at"
    from "public"."donate_ledger" as "l"
    where "l"."account_id" = (select "c"."account_id" from "player"."characters" as "c" where "c"."id" = p_character_id)
      and "l"."asset" in ('donate', 'coin')
    order by "l"."id" desc limit least(p_limit, 100)
$function$;

CREATE OR REPLACE FUNCTION player.donate_state (
  p_character_id bigint
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select jsonb_build_object(
        'enabled', "public"."donate_enabled"(),
        'goldPerCoin', (select "r"."gold_per_coin" from "public"."donate_rates"() as "r"),
        'donate', coalesce("d"."donate", 0), 'coin', coalesce("d"."coin", 0), 'exchanged', coalesce("d"."coin_exchanged", 0),
        'milestones', (select coalesce(jsonb_agg(jsonb_build_object('id', "m"."id", 'coin', "m"."coin_needed", 'name', "m"."name",
                'money', "m"."money", 'gold', "m"."gold", 'items', "m"."items", 'claimed', "k"."account_id" is not null) order by "m"."coin_needed"), '[]')
            from "public"."coin_milestones" as "m"
            left join "public"."coin_milestone_claims" as "k" on "k"."milestone_id" = "m"."id" and "k"."account_id" = "c"."account_id"
            where "m"."is_enabled"),
        'goods', (select coalesce(jsonb_agg(jsonb_build_object('id', "g"."id", 'templateId', "g"."template_id", 'itemType', "g"."item_type",
                'count', "g"."stack_count", 'bound', "g"."is_bound", 'price', "g"."price", 'limit', "g"."account_limit",
                'endsAt', "g"."ends_at", 'bought', (select coalesce(sum("p"."quantity"), 0) from "public"."donate_purchases" as "p"
                    where "p"."good_id" = "g"."id" and "p"."account_id" = "c"."account_id")) order by "g"."sort_order", "g"."id"), '[]')
            from "public"."donate_goods" as "g"
            where "g"."is_enabled" and ("g"."starts_at" is null or "g"."starts_at" <= now()) and ("g"."ends_at" is null or "g"."ends_at" > now())))
    from "player"."characters" as "c"
    left join "public"."donate_accounts" as "d" on "d"."account_id" = "c"."account_id"
    where "c"."id" = p_character_id
$function$;

CREATE OR REPLACE FUNCTION player.exchange_coin (
  p_character_id bigint,
  p_coin         bigint,
  p_gold         bigint,
  p_request      text
)
  RETURNS text
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_account uuid;
    v "public"."donate_accounts";
    v_id bigint;
begin
    if not "public"."donate_enabled"() then
        return 'off';
    end if;
    if p_coin is null or p_coin <= 0 or p_coin > 1000000
        or p_gold is distinct from p_coin * (select "r"."gold_per_coin" from "public"."donate_rates"() as "r") then
        raise exception 'exchange amount is not valid' using errcode = 'P0001';
    end if;
    select "c"."account_id" into v_account from "player"."characters" as "c" where "c"."id" = p_character_id;
    if v_account is null then
        raise exception 'character not found' using errcode = 'P0001';
    end if;
    v := "public"."lock_donate_account"(v_account);
    if exists (select 1 from "public"."coin_exchanges" as "x" where "x"."account_id" = v_account and "x"."request" = p_request) then
        return 'repeated';
    end if;
    if v."coin" < p_coin then
        return 'not_enough';
    end if;
    insert into "public"."coin_exchanges" ("account_id", "character_id", "coin", "gold", "request")
    values (v_account, p_character_id, p_coin, p_gold, p_request) returning "id" into v_id;
    perform "public"."move_donate"(v_account, p_character_id, 'coin', -p_coin, 'exchange', 'exchange:' || v_id);
    perform "public"."move_donate"(v_account, p_character_id, 'coin_exchanged', p_coin, 'exchange', 'exchange:' || v_id);
    perform set_config('mcgame.reason', 'coin:' || v_id, true);
    update "player"."character_wallet" as "w" set "gold" = "w"."gold" + p_gold where "w"."character_id" = p_character_id;
    if not found then
        raise exception 'wallet not found' using errcode = 'P0001';
    end if;
    return 'done';
end;
$function$;

CREATE OR REPLACE FUNCTION public.add_donate (
  p_account_id       uuid,
  p_amount_vnd       bigint,
  p_channel          text,
  p_transaction_code text,
  p_note             text,
  p_admin            text
)
  RETURNS TABLE (
    status   text,
    order_id bigint,
    donate   bigint,
    coin     bigint
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_rates record;
    v_order "public"."donate_orders";
    v "public"."donate_accounts";
    v_pay bigint;
begin
    if not "public"."donate_enabled"() then
        return query select 'off', null::bigint, 0::bigint, 0::bigint;
        return;
    end if;
    if not exists (select 1 from "public"."accounts" as "a" where "a"."id" = p_account_id and "a"."closed_at" is null) then
        return query select 'no_account', null::bigint, 0::bigint, 0::bigint;
        return;
    end if;
    v := "public"."lock_donate_account"(p_account_id);
    select * into v_rates from "public"."donate_rates"();
    insert into "public"."donate_orders" ("account_id", "amount_vnd", "donate", "coin", "channel", "transaction_code", "note", "created_by")
    values (p_account_id, p_amount_vnd, p_amount_vnd / v_rates.vnd * v_rates.donate, p_amount_vnd / v_rates.vnd * v_rates.coin,
            p_channel, trim(p_transaction_code), p_note, p_admin)
    on conflict (upper("transaction_code")) do nothing
    returning * into v_order;
    if v_order."id" is null then
        select * into v_order from "public"."donate_orders" as "o" where upper("o"."transaction_code") = upper(trim(p_transaction_code));
        return query select 'duplicate', v_order."id", v_order."donate", v_order."coin";
        return;
    end if;

    v_pay := least(v."donate_owed", v_order."donate");
    perform "public"."move_donate"(p_account_id, null, 'donate_owed', -v_pay, 'order', 'order:' || v_order."id");
    perform "public"."move_donate"(p_account_id, null, 'donate', v_order."donate" - v_pay, 'order', 'order:' || v_order."id");
    v_pay := least(v."coin_owed", v_order."coin");
    perform "public"."move_donate"(p_account_id, null, 'coin_owed', -v_pay, 'order', 'order:' || v_order."id");
    perform "public"."move_donate"(p_account_id, null, 'coin', v_order."coin" - v_pay, 'order', 'order:' || v_order."id");
    return query select 'added', v_order."id", v_order."donate", v_order."coin";
end;
$function$;

REVOKE ALL ON FUNCTION "public"."add_donate"(uuid, bigint, text, text, text, text) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.donate_enabled()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select coalesce((select "s"."value" = 'true'::jsonb from "public"."gm_settings" as "s" where "s"."key" = 'donate_enabled'), false)
$function$;

REVOKE ALL ON FUNCTION "public"."donate_enabled"() FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.donate_mismatches()
  RETURNS TABLE (
    account_id uuid,
    asset      text,
    balance    bigint,
    ledger     bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    with "kept" as (
        select "d"."account_id", "a"."asset", "a"."balance"
        from "public"."donate_accounts" as "d"
        cross join lateral (values ('donate', "d"."donate"), ('coin', "d"."coin"), ('coin_exchanged', "d"."coin_exchanged"),
            ('donate_owed', "d"."donate_owed"), ('coin_owed', "d"."coin_owed")) as "a"("asset", "balance")
    ), "written" as (
        select "l"."account_id", "l"."asset", sum("l"."amount")::bigint as "ledger" from "public"."donate_ledger" as "l" group by 1, 2
    ), "facts" as (
        select "o"."account_id", "v"."asset", sum("v"."amount")::bigint as "amount"
        from "public"."donate_orders" as "o"
        cross join lateral (values ('donate', "o"."donate"), ('coin', "o"."coin")) as "v"("asset", "amount")
        where "o"."reversed_at" is null group by 1, 2
        union all
        select "x"."account_id", "v"."asset", sum("v"."amount")::bigint
        from "public"."coin_exchanges" as "x" cross join lateral (values ('coin', -"x"."coin"), ('coin_exchanged', "x"."coin")) as "v"("asset", "amount")
        group by 1, 2
        union all
        select "p"."account_id", 'donate', -sum("p"."price")::bigint from "public"."donate_purchases" as "p" group by 1
    ), "expected" as (
        select "f"."account_id", "f"."asset", sum("f"."amount")::bigint as "amount" from "facts" as "f" group by 1, 2
    )
    select "k"."account_id", "k"."asset", "k"."balance", coalesce("w"."ledger", 0)
    from "kept" as "k" left join "written" as "w" using ("account_id", "asset")
    where "k"."balance" <> coalesce("w"."ledger", 0)
    union all
    select "k"."account_id", "k"."asset" || '_records', "k"."balance" - coalesce("o"."balance", 0), coalesce("e"."amount", 0)
    from "kept" as "k"
    left join "kept" as "o" on "o"."account_id" = "k"."account_id" and "o"."asset" = "k"."asset" || '_owed'
    left join "expected" as "e" on "e"."account_id" = "k"."account_id" and "e"."asset" = "k"."asset"
    where "k"."asset" in ('donate', 'coin', 'coin_exchanged') and "k"."balance" - coalesce("o"."balance", 0) <> coalesce("e"."amount", 0)
$function$;

REVOKE ALL ON FUNCTION "public"."donate_mismatches"() FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.donate_rates (
  OUT vnd integer,
  OUT donate integer,
  OUT coin integer,
  OUT gold_per_coin integer
)
  RETURNS record
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO ''
  AS $function$ select 1000, 1, 10, 10 $function$;

REVOKE ALL ON FUNCTION "public"."donate_rates"() FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.donate_report (
  p_days integer
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select jsonb_build_object(
        'totals', (select jsonb_build_object('donate', coalesce(sum("d"."donate"), 0), 'coin', coalesce(sum("d"."coin"), 0),
                'exchanged', coalesce(sum("d"."coin_exchanged"), 0), 'donateOwed', coalesce(sum("d"."donate_owed"), 0),
                'coinOwed', coalesce(sum("d"."coin_owed"), 0)) from "public"."donate_accounts" as "d"),
        'days', (select coalesce(jsonb_agg(to_jsonb("t") order by "t"."day" desc), '[]') from (
            select ("o"."created_at" at time zone 'Asia/Ho_Chi_Minh')::date as "day", count(*) filter (where "o"."channel" <> 'test') as "orders",
                   coalesce(sum("o"."amount_vnd") filter (where "o"."reversed_at" is null and "o"."channel" <> 'test'), 0) as "vnd",
                   coalesce(sum("o"."amount_vnd") filter (where "o"."reversed_at" is not null and "o"."channel" <> 'test'), 0) as "reversed",
                   coalesce(sum("o"."amount_vnd") filter (where "o"."reversed_at" is null and "o"."channel" = 'test'), 0) as "test"
            from "public"."donate_orders" as "o"
            where "o"."created_at" >= (date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh')
                - make_interval(days => least(p_days, 366) - 1)) at time zone 'Asia/Ho_Chi_Minh'
            group by 1) as "t"),
        'accounts', (select coalesce(jsonb_agg(to_jsonb("t")), '[]') from (
            select "a"."id", "a"."username", "d"."donate", "d"."coin", "d"."coin_exchanged", "d"."donate_owed", "d"."coin_owed",
                   (select coalesce(sum("o"."amount_vnd"), 0) from "public"."donate_orders" as "o"
                    where "o"."account_id" = "a"."id" and "o"."reversed_at" is null and "o"."channel" <> 'test') as "vnd"
            from "public"."donate_accounts" as "d" join "public"."accounts" as "a" on "a"."id" = "d"."account_id"
            order by "vnd" desc, "a"."id" limit 100) as "t"),
        'mismatches', (select coalesce(jsonb_agg(to_jsonb("m")), '[]') from "public"."donate_mismatches"() as "m"))
$function$;

REVOKE ALL ON FUNCTION "public"."donate_report"(integer) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.find_donate_accounts (
  p_search text
)
  RETURNS TABLE (
    id          uuid,
    username    text,
    characters  text[],
    donate      bigint,
    coin        bigint,
    donate_owed bigint,
    coin_owed   bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    with "wanted" as (
        select '%' || replace(replace(replace(p_search, '\', '\\'), '%', '\%'), '_', '\_') || '%' as "like"
    ), "hits" as (
        select "a"."id" from "public"."accounts" as "a", "wanted" as "w" where "a"."username" ilike "w"."like"
        union
        select "c"."account_id" from "player"."characters" as "c", "wanted" as "w" where "c"."name" ilike "w"."like"
    )
    select "a"."id", "a"."username"::text,
           array(select "c"."name"::text from "player"."characters" as "c" where "c"."account_id" = "a"."id" order by "c"."id"),
           coalesce("d"."donate", 0), coalesce("d"."coin", 0), coalesce("d"."donate_owed", 0), coalesce("d"."coin_owed", 0)
    from "hits" as "h"
    join "public"."accounts" as "a" on "a"."id" = "h"."id"
    left join "public"."donate_accounts" as "d" on "d"."account_id" = "a"."id"
    where "a"."closed_at" is null
    order by "a"."username" limit 20
$function$;

REVOKE ALL ON FUNCTION "public"."find_donate_accounts"(text) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.keep_donate_ledger()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
    raise exception 'the donate ledger is append only' using errcode = 'P0001';
end;
$function$;

REVOKE ALL ON FUNCTION "public"."keep_donate_ledger"() FROM PUBLIC, "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION public.lock_donate_account (
  p_account_id uuid
)
  RETURNS public.donate_accounts
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare v "public"."donate_accounts";
begin
    insert into "public"."donate_accounts" ("account_id") values (p_account_id) on conflict do nothing;
    select * into v from "public"."donate_accounts" as "d" where "d"."account_id" = p_account_id for update;
    return v;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."lock_donate_account"(uuid) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.move_donate (
  p_account_id   uuid,
  p_character_id bigint,
  p_asset        text,
  p_amount       bigint,
  p_reason       text,
  p_reference    text
)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare v_balance bigint;
begin
    if p_amount = 0 then
        return;
    end if;
    update "public"."donate_accounts" as "d"
    set "donate" = "d"."donate" + case when p_asset = 'donate' then p_amount else 0 end,
        "coin" = "d"."coin" + case when p_asset = 'coin' then p_amount else 0 end,
        "coin_exchanged" = "d"."coin_exchanged" + case when p_asset = 'coin_exchanged' then p_amount else 0 end,
        "donate_owed" = "d"."donate_owed" + case when p_asset = 'donate_owed' then p_amount else 0 end,
        "coin_owed" = "d"."coin_owed" + case when p_asset = 'coin_owed' then p_amount else 0 end,
        "updated_at" = now()
    where "d"."account_id" = p_account_id
    returning case p_asset when 'donate' then "d"."donate" when 'coin' then "d"."coin" when 'coin_exchanged' then "d"."coin_exchanged"
        when 'donate_owed' then "d"."donate_owed" when 'coin_owed' then "d"."coin_owed" end into v_balance;
    if v_balance is null then
        raise exception 'donate account or asset not found' using errcode = 'P0001';
    end if;
    insert into "public"."donate_ledger" ("account_id", "character_id", "asset", "amount", "balance", "reason", "reference")
    values (p_account_id, p_character_id, p_asset, p_amount, v_balance, p_reason, p_reference);
end;
$function$;

REVOKE ALL ON FUNCTION "public"."move_donate"(uuid, bigint, text, bigint, text, text) FROM PUBLIC, "anon", "authenticated";

CREATE OR REPLACE FUNCTION public.reverse_donate (
  p_order_id bigint,
  p_reason   text,
  p_admin    text
)
  RETURNS TABLE (
    status      text,
    donate_owed bigint,
    coin_owed   bigint
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_order "public"."donate_orders";
    v "public"."donate_accounts";
    v_donate bigint;
    v_coin bigint;
    v_reference text := 'reverse:' || p_order_id;
begin
    if length(trim(coalesce(p_reason, ''))) < 3 then
        raise exception 'a reason is needed' using errcode = 'P0001';
    end if;
    select "o"."account_id" into v_order."account_id" from "public"."donate_orders" as "o" where "o"."id" = p_order_id;
    if v_order."account_id" is null then
        return query select 'no_order', 0::bigint, 0::bigint;
        return;
    end if;
    v := "public"."lock_donate_account"(v_order."account_id");
    update "public"."donate_orders" as "o" set "reversed_at" = now(), "reversed_by" = p_admin, "reverse_reason" = trim(p_reason)
    where "o"."id" = p_order_id and "o"."reversed_at" is null returning * into v_order;
    if not found then
        return query select 'already', 0::bigint, 0::bigint;
        return;
    end if;
    v_donate := least(v."donate", v_order."donate");
    v_coin := least(v."coin", v_order."coin");
    perform "public"."move_donate"(v_order."account_id", null, 'donate', -v_donate, 'reverse', v_reference);
    perform "public"."move_donate"(v_order."account_id", null, 'coin', -v_coin, 'reverse', v_reference);
    perform "public"."move_donate"(v_order."account_id", null, 'donate_owed', v_order."donate" - v_donate, 'reverse', v_reference);
    perform "public"."move_donate"(v_order."account_id", null, 'coin_owed', v_order."coin" - v_coin, 'reverse', v_reference);
    return query select 'reversed', v_order."donate" - v_donate, v_order."coin" - v_coin;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."reverse_donate"(bigint, text, text) FROM PUBLIC, "anon", "authenticated";

ALTER TABLE "public"."coin_exchanges"
  ADD CONSTRAINT "coin_exchanges_account_id_fkey" FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE "public"."coin_milestone_claims"
  ADD CONSTRAINT "coin_milestone_claims_account_id_fkey" FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE "public"."coin_milestone_claims"
  ADD CONSTRAINT "coin_milestone_claims_milestone_id_fkey" FOREIGN KEY (milestone_id) REFERENCES public.coin_milestones(id) ON DELETE RESTRICT;

ALTER TABLE "public"."donate_accounts"
  ADD CONSTRAINT "donate_accounts_account_id_fkey" FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE "public"."donate_ledger"
  ADD CONSTRAINT "donate_ledger_account_id_fkey" FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE "public"."donate_orders"
  ADD CONSTRAINT "donate_orders_account_id_fkey" FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE "public"."donate_purchases"
  ADD CONSTRAINT "donate_purchases_account_id_fkey" FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE RESTRICT;

ALTER TABLE "public"."donate_purchases"
  ADD CONSTRAINT "donate_purchases_good_id_fkey" FOREIGN KEY (good_id) REFERENCES public.donate_goods(id) ON DELETE RESTRICT;

CREATE UNIQUE INDEX donate_orders_code_key ON public.donate_orders USING btree (upper(transaction_code));

CREATE INDEX idx_coin_milestone_claims_account ON public.coin_milestone_claims USING btree (account_id);

CREATE INDEX idx_donate_ledger_account ON public.donate_ledger USING btree (account_id, id DESC);

CREATE INDEX idx_donate_orders_account ON public.donate_orders USING btree (account_id, id DESC);

CREATE INDEX idx_donate_orders_created ON public.donate_orders USING btree (created_at DESC);

CREATE INDEX idx_donate_purchases_good ON public.donate_purchases USING btree (good_id, account_id);

CREATE TRIGGER donate_ledger_append_only
  BEFORE DELETE OR UPDATE ON public.donate_ledger
  FOR EACH ROW
  EXECUTE FUNCTION public.keep_donate_ledger();

CREATE TRIGGER donate_ledger_no_truncate
  BEFORE TRUNCATE ON public.donate_ledger
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.keep_donate_ledger();

REVOKE ALL ON FUNCTION "player"."buy_donate_good"(bigint, bigint, integer, bigint, text, jsonb) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."buy_donate_good"(bigint, bigint, integer, bigint, text, jsonb) TO "game_server";

REVOKE ALL ON FUNCTION "player"."buy_donate_good"(bigint, bigint, integer, bigint, text, jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."buy_donate_good"(bigint, bigint, integer, bigint, text, jsonb) TO "postgres";

REVOKE ALL ON FUNCTION "player"."claim_coin_milestone"(bigint, bigint, integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."claim_coin_milestone"(bigint, bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."claim_coin_milestone"(bigint, bigint, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."claim_coin_milestone"(bigint, bigint, integer) TO "postgres";

REVOKE ALL ON FUNCTION "player"."donate_history"(bigint, integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."donate_history"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."donate_history"(bigint, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."donate_history"(bigint, integer) TO "postgres";

REVOKE ALL ON FUNCTION "player"."donate_state"(bigint) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."donate_state"(bigint) TO "game_server";

REVOKE ALL ON FUNCTION "player"."donate_state"(bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."donate_state"(bigint) TO "postgres";

REVOKE ALL ON FUNCTION "player"."exchange_coin"(bigint, bigint, bigint, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."exchange_coin"(bigint, bigint, bigint, text) TO "game_server";

REVOKE ALL ON FUNCTION "player"."exchange_coin"(bigint, bigint, bigint, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."exchange_coin"(bigint, bigint, bigint, text) TO "postgres";

REVOKE ALL ON FUNCTION "public"."add_donate"(uuid, bigint, text, text, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."add_donate"(uuid, bigint, text, text, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."add_donate"(uuid, bigint, text, text, text, text) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."donate_enabled"() TO "game_server";

REVOKE ALL ON FUNCTION "public"."donate_enabled"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."donate_enabled"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."donate_enabled"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."donate_mismatches"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."donate_mismatches"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."donate_mismatches"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."donate_rates"() TO "game_server";

REVOKE ALL ON FUNCTION "public"."donate_rates"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."donate_rates"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."donate_rates"() TO "service_role";

REVOKE ALL ON FUNCTION "public"."donate_report"(integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."donate_report"(integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."donate_report"(integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."find_donate_accounts"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."find_donate_accounts"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."find_donate_accounts"(text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."keep_donate_ledger"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."keep_donate_ledger"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."lock_donate_account"(uuid) TO "game_server";

REVOKE ALL ON FUNCTION "public"."lock_donate_account"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."lock_donate_account"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."lock_donate_account"(uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."move_donate"(uuid, bigint, text, bigint, text, text) TO "game_server";

REVOKE ALL ON FUNCTION "public"."move_donate"(uuid, bigint, text, bigint, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."move_donate"(uuid, bigint, text, bigint, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."move_donate"(uuid, bigint, text, bigint, text, text) TO "service_role";

REVOKE ALL ON FUNCTION "public"."reverse_donate"(bigint, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."reverse_donate"(bigint, text, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."reverse_donate"(bigint, text, text) TO "service_role";

REVOKE ALL ON SEQUENCE "public"."coin_exchanges_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."coin_exchanges_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."coin_exchanges_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."coin_exchanges_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."coin_exchanges_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."coin_exchanges_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."coin_exchanges_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."coin_exchanges_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."coin_milestones_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."coin_milestones_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."coin_milestones_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."coin_milestones_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."coin_milestones_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."coin_milestones_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."coin_milestones_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."coin_milestones_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."donate_goods_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_goods_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."donate_goods_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_goods_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."donate_goods_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_goods_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."donate_goods_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_goods_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."donate_ledger_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_ledger_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."donate_ledger_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_ledger_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."donate_ledger_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_ledger_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."donate_ledger_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_ledger_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."donate_orders_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_orders_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."donate_orders_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_orders_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."donate_orders_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_orders_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."donate_orders_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_orders_id_seq" TO "service_role";

REVOKE ALL ON SEQUENCE "public"."donate_purchases_id_seq" FROM "anon";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_purchases_id_seq" TO "anon";

REVOKE ALL ON SEQUENCE "public"."donate_purchases_id_seq" FROM "authenticated";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_purchases_id_seq" TO "authenticated";

REVOKE ALL ON SEQUENCE "public"."donate_purchases_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_purchases_id_seq" TO "postgres";

REVOKE ALL ON SEQUENCE "public"."donate_purchases_id_seq" FROM "service_role";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."donate_purchases_id_seq" TO "service_role";

GRANT INSERT, SELECT ON TABLE "public"."coin_exchanges" TO "game_server";

REVOKE ALL ON TABLE "public"."coin_exchanges" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."coin_exchanges" TO "postgres";

REVOKE ALL ON TABLE "public"."coin_exchanges" FROM "service_role";

GRANT SELECT ON TABLE "public"."coin_exchanges" TO "service_role";

GRANT INSERT, SELECT ON TABLE "public"."coin_milestone_claims" TO "game_server";

REVOKE ALL ON TABLE "public"."coin_milestone_claims" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."coin_milestone_claims" TO "postgres";

REVOKE ALL ON TABLE "public"."coin_milestone_claims" FROM "service_role";

GRANT SELECT ON TABLE "public"."coin_milestone_claims" TO "service_role";

GRANT UPDATE ("updated_at") ON TABLE "public"."coin_milestones" TO "game_server";

GRANT SELECT ON TABLE "public"."coin_milestones" TO "game_server";

REVOKE ALL ON TABLE "public"."coin_milestones" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."coin_milestones" TO "postgres";

REVOKE ALL ON TABLE "public"."coin_milestones" FROM "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."coin_milestones" TO "service_role";

GRANT INSERT, SELECT, UPDATE ON TABLE "public"."donate_accounts" TO "game_server";

REVOKE ALL ON TABLE "public"."donate_accounts" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."donate_accounts" TO "postgres";

REVOKE ALL ON TABLE "public"."donate_accounts" FROM "service_role";

GRANT INSERT, SELECT, UPDATE ON TABLE "public"."donate_accounts" TO "service_role";

GRANT UPDATE ("updated_at") ON TABLE "public"."donate_goods" TO "game_server";

GRANT SELECT ON TABLE "public"."donate_goods" TO "game_server";

REVOKE ALL ON TABLE "public"."donate_goods" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."donate_goods" TO "postgres";

REVOKE ALL ON TABLE "public"."donate_goods" FROM "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."donate_goods" TO "service_role";

GRANT INSERT, SELECT ON TABLE "public"."donate_ledger" TO "game_server";

REVOKE ALL ON TABLE "public"."donate_ledger" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."donate_ledger" TO "postgres";

REVOKE ALL ON TABLE "public"."donate_ledger" FROM "service_role";

GRANT INSERT, SELECT ON TABLE "public"."donate_ledger" TO "service_role";

GRANT SELECT ON TABLE "public"."donate_orders" TO "game_server";

REVOKE ALL ON TABLE "public"."donate_orders" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."donate_orders" TO "postgres";

REVOKE ALL ON TABLE "public"."donate_orders" FROM "service_role";

GRANT INSERT, SELECT, UPDATE ON TABLE "public"."donate_orders" TO "service_role";

GRANT INSERT, SELECT ON TABLE "public"."donate_purchases" TO "game_server";

REVOKE ALL ON TABLE "public"."donate_purchases" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."donate_purchases" TO "postgres";

REVOKE ALL ON TABLE "public"."donate_purchases" FROM "service_role";

GRANT SELECT ON TABLE "public"."donate_purchases" TO "service_role";

REVOKE ALL ON FUNCTION "public"."add_donate"(uuid, bigint, text, text, text, text), "public"."reverse_donate"(bigint, text, text), "public"."donate_mismatches"(), "public"."donate_report"(integer), "public"."find_donate_accounts"(text), "public"."keep_donate_ledger"() FROM "game_server";
