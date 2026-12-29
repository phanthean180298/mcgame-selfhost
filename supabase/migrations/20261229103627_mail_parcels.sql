SET local check_function_bodies = off;

DROP FUNCTION "player"."list_mails_with_items"(bigint, bigint, integer);

ALTER TABLE "player"."mails"
  ADD COLUMN "cod_money" bigint NOT NULL DEFAULT 0;

ALTER TABLE "player"."mails"
  ADD COLUMN "cod_gold" bigint NOT NULL DEFAULT 0;

ALTER TABLE "player"."mails"
  ADD COLUMN "pet" jsonb;

ALTER TABLE "player"."mails"
  ADD COLUMN "returned_from" bigint;

CREATE OR REPLACE FUNCTION player.assets_given_away (
  p_character_id bigint,
  p_since        timestamp with time zone
)
  RETURNS TABLE (
    kind        text,
    template_id integer,
    item_id     bigint,
    amount      bigint
  )
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
    select "g"."kind", "g"."template_id", "g"."item_id", sum("g"."amount")::bigint from (
    select 'item' as "kind", "l"."template_id", "l"."item_id",
           sum(case when "l"."action" = 'transfer' then coalesce("l"."new_count", 1) else coalesce("l"."old_count", 1) - coalesce("l"."new_count", 0) end) as "amount"
    from "player"."item_ledger" "l"
    where "l"."from_character_id" = "p_character_id" and "l"."created_at" > "p_since" - interval '5 seconds'
      and ("l"."action" = 'transfer'
           or ("l"."reason" = 'rpc:contribMaterial' and coalesce("l"."old_count", 1) > coalesce("l"."new_count", 0)))
    group by "l"."template_id", "l"."item_id"
    union all
    select "l"."currency", null, null, -sum("l"."delta")
    from "player"."currency_ledger" "l"
    where "l"."character_id" = "p_character_id" and "l"."created_at" > "p_since" - interval '5 seconds'
      and "l"."delta" < 0 and "l"."currency" in ('money', 'money_bind', 'gold', 'gold_bind')
      and ("l"."reason" in ('trade', 'rpc:contribMoney') or "l"."reason" like 'mail\_cod:%')
    group by "l"."currency"
    union all
    select 'item', "a"."template_id", ("a"."item" ->> 'id')::bigint, "a"."stack_count"
    from "player"."auctions" "a"
    left join "player"."mails" "m" on "m"."id" = "a"."return_mail_id"
    where "a"."seller_id" = "p_character_id" and "a"."created_at" > "p_since" - interval '5 seconds'
      and not coalesce("m"."attachments_claimed", false)
    union all
    select case "a"."currency_type" when 1 then 'money' else 'gold' end, null, null, sum("b"."bid_amount")
    from "player"."auction_bids" "b"
    join "player"."auctions" "a" on "a"."id" = "b"."auction_id"
    left join "player"."mails" "m" on "m"."id" = "b"."refund_mail_id"
    where "b"."bidder_id" = "p_character_id" and "b"."created_at" > "p_since" - interval '5 seconds'
      and not coalesce("m"."attachments_claimed", false)
    group by "a"."currency_type"
    union all
    select 'item', "a"."template_id", ("a"."item" ->> 'id')::bigint, "a"."stack_count"
    from "player"."mails" "m" join "player"."mail_attachments" "a" on "a"."mail_id" = "m"."id"
    where "m"."sender_id" = "p_character_id" and "m"."created_at" > "p_since" - interval '5 seconds' and "a"."item" is not null
      and not exists (select 1 from "player"."mails" "b" where "b"."returned_from" = "m"."id" and "b"."attachments_claimed")
    union all
    select "v"."kind", null, null, sum("v"."amount")
    from "player"."mails" "m" cross join lateral (values ('money', "m"."money"), ('gold', "m"."gold"::bigint)) as "v"("kind", "amount")
    where "m"."sender_id" = "p_character_id" and "m"."created_at" > "p_since" - interval '5 seconds' and "v"."amount" > 0
      and not exists (select 1 from "player"."mails" "b" where "b"."returned_from" = "m"."id" and "b"."attachments_claimed")
    group by "v"."kind"
    ) as "g" group by "g"."kind", "g"."template_id", "g"."item_id";
$function$;

CREATE OR REPLACE FUNCTION player.claim_parcel (
  p_mail_id      bigint,
  p_recipient_id bigint,
  p_items        jsonb,
  p_cod_money    bigint,
  p_cod_gold     bigint,
  p_days         integer
)
  RETURNS TABLE (
    status       text,
    item_ids     bigint[],
    paid_mail_id bigint,
    paid_to      bigint
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_mail "player"."mails";
    v_claim record;
    v_paid bigint;
    v_name text;
begin
    select * into v_mail from "player"."mails" as "m"
    where "m"."id" = p_mail_id and "m"."recipient_id" = p_recipient_id
    for update;
    select * into v_claim from "player"."claim_mail"(p_mail_id, p_recipient_id, p_items);
    if v_claim."status" <> 'claimed' then
        return query select v_claim."status", null::bigint[], 0::bigint, 0::bigint;
        return;
    end if;
    if v_mail."sender_id" is null then
        v_mail."cod_money" := 0;
        v_mail."cod_gold" := 0;
    end if;
    if v_mail."cod_money" <> p_cod_money or v_mail."cod_gold" <> p_cod_gold then
        raise exception 'mail cost changed' using errcode = 'P0001';
    end if;
    if p_cod_money > 0 or p_cod_gold > 0 then
        perform set_config('mcgame.reason', 'mail_cod:' || p_mail_id, true);
        update "player"."character_wallet" as "w"
        set "money" = "w"."money" - p_cod_money, "gold" = "w"."gold" - p_cod_gold
        where "w"."character_id" = p_recipient_id and "w"."money" >= p_cod_money and "w"."gold" >= p_cod_gold;
        if not found then
            raise exception 'not enough currency' using errcode = 'P0001';
        end if;
        select "c"."name" into v_name from "player"."characters" as "c" where "c"."id" = p_recipient_id;
        insert into "player"."mails" ("sender_name", "recipient_id", "title", "content", "money", "gold", "expires_at")
        values ('Hệ thống', v_mail."sender_id", 'Tiền thu phí', '[' || v_name || '] đã trả tiền cho thư thu phí "' || v_mail."title" || '" của bạn.',
                p_cod_money, p_cod_gold, now() + make_interval(days => p_days))
        returning "id" into v_paid;
    end if;
    if v_mail."pet" is not null then
        perform "player"."give_pet_of_mail"(p_recipient_id, v_mail."pet");
    end if;
    return query select 'claimed', v_claim."item_ids", coalesce(v_paid, 0::bigint), coalesce(v_mail."sender_id", 0::bigint);
end;
$function$;

CREATE OR REPLACE FUNCTION player.drop_mails (
  p_mail_ids     bigint[],
  p_recipient_id bigint,
  p_days         integer
)
  RETURNS TABLE (
    id      bigint,
    back_id bigint,
    back_to bigint
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_gone bigint[];
begin
    select coalesce(array_agg("d"."id"), '{}') into v_gone from "player"."delete_mails"(p_mail_ids, p_recipient_id) as "d"("id");
    return query
        select "g"."id", coalesce("b"."mail_id", 0::bigint), coalesce("b"."recipient_id", 0::bigint)
        from unnest(v_gone) as "g"("id")
        left join "player"."return_parcels"(v_gone, p_days) as "b" on "b"."returned_from" = "g"."id";
end;
$function$;

CREATE OR REPLACE FUNCTION player.give_pet_of_mail (
  p_character_id bigint,
  p_pet          jsonb
)
  RETURNS void
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
    perform "player"."put_snapshot_rows"('character_pets', jsonb_build_array(
        (p_pet #> '{character_pets,0}') || jsonb_build_object('character_id', p_character_id, 'updated_at', now())));
    perform "player"."put_snapshot_rows"('pet_skills', p_pet -> 'pet_skills');
    perform "player"."put_snapshot_rows"('pet_stat_features', p_pet -> 'pet_stat_features');
    perform "player"."put_snapshot_rows"('pet_buffs', p_pet -> 'pet_buffs');
end;
$function$;

CREATE OR REPLACE FUNCTION player.list_mails_with_items (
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
    is_bound     boolean,
    item         jsonb,
    cod_money    bigint,
    cod_gold     bigint,
    pet          jsonb
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "m"."id", coalesce("m"."sender_id", 0), "m"."sender_name"::text, "m"."recipient_id", "m"."title"::text,
           coalesce("m"."content", ''), coalesce("m"."money", 0), coalesce("m"."gold", 0)::bigint,
           coalesce("m"."attachments_claimed", false), "m"."read_at", "m"."created_at",
           coalesce("a"."template_id", 0), coalesce("a"."item_type", 0), coalesce("a"."stack_count", 0),
           coalesce("a"."is_bound", false), "a"."item",
           case when "m"."sender_id" is null then 0 else "m"."cod_money" end, case when "m"."sender_id" is null then 0 else "m"."cod_gold" end,
           "m"."pet" #> '{character_pets,0}'
    from "player"."mails" as "m"
    left join "player"."mail_attachments" as "a" on "a"."mail_id" = "m"."id" and "a"."slot_index" = 0
    where "m"."recipient_id" = p_recipient_id
      and (p_mail_id = 0 or "m"."id" = p_mail_id)
      and "m"."deleted_at" is null
      and "m"."expires_at" > now()
    order by "m"."created_at" desc, "m"."id" desc
    limit p_limit;
$function$;

CREATE OR REPLACE FUNCTION player.restore_character_snapshot (
  p_snapshot_id  bigint,
  p_character_id bigint
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
    v_data jsonb;
    v_since timestamptz;
    v_items jsonb;
    v_pets jsonb;
    v_souls jsonb;
    v_rows jsonb;
    v_table text;
    v_set text;
    v_held bigint;
begin
    perform 1 from "player"."characters" where "id" = "p_character_id" for update;
    select "data", "taken_at" into v_data, v_since from "player"."character_snapshots"
    where "id" = "p_snapshot_id" and "character_id" = "p_character_id";
    if v_data is null then
        raise exception 'this copy does not exist or belongs to another player';
    end if;
    if exists (select 1 from jsonb_array_elements(v_data -> 'character_pets') "p"
        join "player"."character_pets" "o" on "o"."id" = ("p"."value" ->> 'id')::bigint where "o"."character_id" <> "p_character_id") then
        raise exception 'a pet of this copy belongs to another player now';
    end if;
    if exists (select 1 from jsonb_array_elements(v_data -> 'character_pets') "p"
        join "player"."mails" "m" on ("m"."pet" #>> '{character_pets,0,id}') = ("p"."value" ->> 'id')
        where "m"."deleted_at" is null and not coalesce("m"."attachments_claimed", false)) then
        raise exception 'a pet of this copy lies in a mail now';
    end if;

    select coalesce(jsonb_agg("item" || jsonb_build_object('stack_count', coalesce(("item" ->> 'stack_count')::bigint, 1) - "held_back"))
               filter (where "held_back" = 0 or coalesce(("item" ->> 'stack_count')::bigint, 1) > "held_back"), '[]'),
           coalesce(sum("held_back"), 0)
    into v_items, v_held
    from "player"."snapshot_items_to_return"("p_snapshot_id");

    perform "player"."take_character_snapshots"(array["p_character_id"], 'before_restore');
    perform set_config('mcgame.reason', 'snapshot:' || "p_snapshot_id", true);

    delete from "player"."character_items" "t" where "t"."character_id" = "p_character_id"
      and not exists (select 1 from jsonb_array_elements(v_items) "i" where ("i"."value" ->> 'id')::bigint = "t"."id");
    with "parked" as (
        select "id", -1000000 - row_number() over (order by "id") as "slot" from "player"."character_items" where "character_id" = "p_character_id"
    )
    update "player"."character_items" "t" set "slot_index" = "parked"."slot" from "parked" where "t"."id" = "parked"."id";
    select string_agg(format('%1$I = excluded.%1$I', "k"), ', ') into v_set from jsonb_object_keys(v_items -> 0) "k"
    where exists (select 1 from "pg_catalog"."pg_attribute" where "attrelid" = '"player"."character_items"'::regclass and "attname" = "k" and "attnum" > 0);
    perform "player"."put_snapshot_rows"('character_items', v_items, 'on conflict ("id") do update set ' || v_set);

    v_pets := v_data -> 'character_pets';
    delete from "player"."character_pets" "t" where "t"."character_id" = "p_character_id"
      and not exists (select 1 from jsonb_array_elements(v_pets) "p" where ("p"."value" ->> 'id')::bigint = "t"."id");
    select string_agg(format('%1$I = excluded.%1$I', "k"), ', ') into v_set from jsonb_object_keys(v_pets -> 0) "k"
    where exists (select 1 from "pg_catalog"."pg_attribute" where "attrelid" = '"player"."character_pets"'::regclass and "attname" = "k" and "attnum" > 0);
    perform "player"."put_snapshot_rows"('character_pets', v_pets, 'on conflict ("id") do update set ' || v_set);

    v_rows := v_data -> 'character_currencies';
    update "player"."character_currencies" "t" set "amount" = 0 where "t"."character_id" = "p_character_id" and "t"."amount" <> 0
      and not exists (select 1 from jsonb_array_elements(v_rows) "r" where ("r"."value" ->> 'id')::bigint = "t"."id");
    perform "player"."put_snapshot_rows"('character_currencies', v_rows, 'on conflict ("id") do update set "amount" = excluded."amount", "expires_at" = excluded."expires_at"');

    v_rows := v_data #> '{character_wallet,0}';
    if v_rows is not null then
        select v_rows || coalesce(jsonb_object_agg("g"."kind", greatest(coalesce((v_rows ->> "g"."kind")::bigint, 0) - "g"."amount", 0)), '{}') into v_rows
        from "player"."assets_given_away"("p_character_id", v_since) "g" where "g"."kind" <> 'item';
        select string_agg(format('%1$I = excluded.%1$I', "k"), ', ') into v_set from jsonb_object_keys(v_rows) "k"
        where exists (select 1 from "pg_catalog"."pg_attribute" where "attrelid" = '"player"."character_wallet"'::regclass and "attname" = "k" and "attnum" > 0);
        perform "player"."put_snapshot_rows"('character_wallet', jsonb_build_array(v_rows), 'on conflict ("character_id") do update set ' || v_set);
    end if;

    select coalesce(jsonb_agg("r"."value"), '[]') into v_souls from jsonb_array_elements(v_data -> 'item_souls') "r"
    where exists (select 1 from "player"."character_items" "i" where "i"."id" = ("r"."value" ->> 'item_id')::bigint and "i"."character_id" = "p_character_id");
    v_data := v_data || jsonb_build_object('item_souls', v_souls);

    for v_table in select "table_name" from "player"."character_table_kinds"()
        where "kept" and "table_name" not in ('character_items', 'character_pets', 'character_currencies', 'character_wallet') and v_data ? "table_name"
    loop
        execute format('delete from "player".%I "t" where %s', v_table, "player"."snapshot_filter"(v_table)) using "p_character_id";
        perform "player"."put_snapshot_rows"(v_table, v_data -> v_table);
    end loop;

    update "player"."characters" "c" set
        "class_id" = "r"."class_id", "gender" = "r"."gender", "dress_info" = "r"."dress_info",
        "vip_type" = "r"."vip_type", "vip_expires_at" = "r"."vip_expires_at"
    from jsonb_populate_record(null::"player"."characters", v_data -> 'characters') "r"
    where "c"."id" = "p_character_id";

    return jsonb_build_object('items', jsonb_array_length(v_items), 'pets', jsonb_array_length(v_pets), 'heldBack', v_held);
end;
$function$;

CREATE OR REPLACE FUNCTION player.return_expired_parcels (
  p_limit integer,
  p_days  integer
)
  RETURNS TABLE (
    mail_id      bigint,
    recipient_id bigint
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_gone bigint[];
begin
    with "late" as (
        select "m"."id" from "player"."mails" as "m"
        where "m"."expires_at" <= now() and "m"."deleted_at" is null and not coalesce("m"."attachments_claimed", false)
          and "m"."sender_id" is not null
          and ("m"."money" > 0 or "m"."gold" > 0 or "m"."pet" is not null or "m"."has_attachments")
        order by "m"."id" limit p_limit
        for update skip locked
    ), "gone" as (
        update "player"."mails" as "m" set "deleted_at" = now() from "late" where "m"."id" = "late"."id" returning "m"."id"
    )
    select coalesce(array_agg("gone"."id"), '{}') into v_gone from "gone";
    return query select "b"."mail_id", "b"."recipient_id" from "player"."return_parcels"(v_gone, p_days) as "b";
end;
$function$;

CREATE OR REPLACE FUNCTION player.return_parcels (
  p_mail_ids bigint[],
  p_days     integer
)
  RETURNS TABLE (
    returned_from bigint,
    mail_id       bigint,
    recipient_id  bigint
  )
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    with "back" as (
        insert into "player"."mails" as "n" (
            "sender_name", "recipient_id", "title", "content", "money", "gold", "pet", "has_attachments", "expires_at", "returned_from"
        )
        select 'Hệ thống', "m"."sender_id", left('Trả lại: ' || "m"."title", 100),
               'Thư bạn gửi cho [' || "c"."name" || '] không được nhận, vật phẩm và tiền trong thư được trả lại cho bạn.',
               "m"."money", "m"."gold", "m"."pet", "m"."has_attachments", now() + make_interval(days => p_days), "m"."id"
        from "player"."mails" as "m" join "player"."characters" as "c" on "c"."id" = "m"."recipient_id"
        where "m"."id" = any (p_mail_ids) and "m"."deleted_at" is not null and not coalesce("m"."attachments_claimed", false)
          and "m"."sender_id" is not null
          and ("m"."money" > 0 or "m"."gold" > 0 or "m"."pet" is not null or "m"."has_attachments")
        on conflict ("returned_from") do nothing
        returning "n"."returned_from", "n"."id", "n"."recipient_id"
    ), "things" as (
        insert into "player"."mail_attachments" ("mail_id", "slot_index", "template_id", "item_type", "stack_count", "is_bound", "item")
        select "b"."id", "a"."slot_index", "a"."template_id", "a"."item_type", "a"."stack_count", "a"."is_bound", "a"."item"
        from "back" as "b" join "player"."mail_attachments" as "a" on "a"."mail_id" = "b"."returned_from"
    )
    select "returned_from", "id", "recipient_id" from "back";
$function$;

CREATE OR REPLACE FUNCTION player.send_parcel (
  p_sender_id      bigint,
  p_recipient_name text,
  p_subject        text,
  p_content        text,
  p_money          bigint,
  p_gold           bigint,
  p_cod_money      bigint,
  p_cod_gold       bigint,
  p_item_id        bigint,
  p_stack          integer,
  p_pet_id         bigint,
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
    v_sent record;
    v_item "player"."character_items";
    v_pet jsonb;
begin
    if least(p_money, p_gold, p_cod_money, p_cod_gold) < 0 or (p_item_id > 0 and p_pet_id > 0)
       or (p_money = 0 and p_gold = 0 and p_item_id = 0 and p_pet_id = 0) then
        raise exception 'invalid parcel' using errcode = 'P0001';
    end if;
    select * into v_sent from "player"."send_player_mail"(p_sender_id, p_recipient_name, p_subject, p_content, p_mailbox_limit, p_daily_limit, p_days);
    if v_sent."status" <> 'sent' then
        return query select v_sent."status", v_sent."mail_id", v_sent."recipient_id", v_sent."recipient_name";
        return;
    end if;

    perform set_config('mcgame.reason', 'mail_send:' || v_sent."mail_id", true);
    if p_money > 0 or p_gold > 0 then
        update "player"."character_wallet" as "w"
        set "money" = "w"."money" - p_money, "gold" = "w"."gold" - p_gold
        where "w"."character_id" = p_sender_id and "w"."money" >= p_money and "w"."gold" >= p_gold;
        if not found then
            raise exception 'not enough currency' using errcode = 'P0001';
        end if;
    end if;
    if p_item_id > 0 then
        delete from "player"."character_items" as "i"
        where "i"."id" = p_item_id and "i"."character_id" = p_sender_id and "i"."slot_type" = 0 and "i"."stack_count" = p_stack
          and not coalesce("i"."is_bound", false)
          and not exists (select 1 from "player"."item_souls" as "s" where "s"."item_id" = "i"."id")
        returning * into v_item;
        if v_item."id" is null then
            raise exception 'mail item changed' using errcode = 'P0001';
        end if;
        insert into "player"."mail_attachments" ("mail_id", "slot_index", "template_id", "item_type", "stack_count", "is_bound", "item")
        values (v_sent."mail_id", 0, v_item."template_id", v_item."item_type", v_item."stack_count", false, to_jsonb(v_item));
    end if;
    if p_pet_id > 0 then
        v_pet := "player"."take_pet_for_mail"(p_sender_id, p_pet_id);
    end if;
    update "player"."mails" as "m"
    set "money" = p_money, "gold" = p_gold, "cod_money" = p_cod_money, "cod_gold" = p_cod_gold,
        "has_attachments" = p_item_id > 0, "pet" = v_pet
    where "m"."id" = v_sent."mail_id";
    return query select 'sent', v_sent."mail_id", v_sent."recipient_id", v_sent."recipient_name";
end;
$function$;

CREATE OR REPLACE FUNCTION player.take_pet_for_mail (
  p_character_id bigint,
  p_pet_id       bigint
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_pet jsonb;
begin
    perform 1 from "player"."character_pets" as "p" where "p"."id" = p_pet_id and "p"."character_id" = p_character_id for update;
    select jsonb_build_object(
        'character_pets', jsonb_build_array(to_jsonb("p")),
        'pet_skills', coalesce((select jsonb_agg(to_jsonb("s")) from "player"."pet_skills" as "s" where "s"."pet_id" = "p"."id"), '[]'),
        'pet_stat_features', coalesce((select jsonb_agg(to_jsonb("f")) from "player"."pet_stat_features" as "f" where "f"."pet_id" = "p"."id"), '[]'),
        'pet_buffs', coalesce((select jsonb_agg(to_jsonb("b")) from "player"."pet_buffs" as "b" where "b"."pet_id" = "p"."id"), '[]'))
    into v_pet
    from "player"."character_pets" as "p"
    where "p"."id" = p_pet_id and "p"."character_id" = p_character_id
      and not coalesce("p"."is_following", false) and not coalesce("p"."is_mounting", false);
    if v_pet is null then
        raise exception 'mail pet changed' using errcode = 'P0001';
    end if;
    delete from "player"."character_pets" as "p" where "p"."id" = p_pet_id;
    return v_pet;
end;
$function$;

ALTER TABLE "player"."mails"
  ADD CONSTRAINT "mails_cod_gold_check" CHECK ((cod_gold >= 0));

ALTER TABLE "player"."mails"
  ADD CONSTRAINT "mails_cod_money_check" CHECK ((cod_money >= 0));

ALTER TABLE "player"."mails"
  ADD CONSTRAINT "mails_returned_from_fkey" FOREIGN KEY (returned_from) REFERENCES player.mails(id) ON DELETE SET NULL;

ALTER TABLE "player"."mails"
  ADD CONSTRAINT "mails_returned_from_key" UNIQUE (returned_from);

GRANT EXECUTE ON FUNCTION "player"."claim_parcel"(bigint, bigint, jsonb, bigint, bigint, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."claim_parcel"(bigint, bigint, jsonb, bigint, bigint, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."claim_parcel"(bigint, bigint, jsonb, bigint, bigint, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."drop_mails"(bigint[], bigint, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."drop_mails"(bigint[], bigint, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."drop_mails"(bigint[], bigint, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."give_pet_of_mail"(bigint, jsonb) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."give_pet_of_mail"(bigint, jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."give_pet_of_mail"(bigint, jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."list_mails_with_items"(bigint, bigint, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."list_mails_with_items"(bigint, bigint, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."list_mails_with_items"(bigint, bigint, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."return_expired_parcels"(integer, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."return_expired_parcels"(integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."return_expired_parcels"(integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."return_parcels"(bigint[], integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."return_parcels"(bigint[], integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."return_parcels"(bigint[], integer) TO "postgres";

GRANT EXECUTE
  ON FUNCTION "player"."send_parcel"(bigint, text, text, text, bigint, bigint, bigint, bigint, bigint, integer, bigint, integer, integer, integer)
  TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."send_parcel"(bigint, text, text, text, bigint, bigint, bigint, bigint, bigint, integer, bigint, integer, integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."send_parcel"(bigint, text, text, text, bigint, bigint, bigint, bigint, bigint, integer, bigint, integer, integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."take_pet_for_mail"(bigint, bigint) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."take_pet_for_mail"(bigint, bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."take_pet_for_mail"(bigint, bigint) TO "postgres";
