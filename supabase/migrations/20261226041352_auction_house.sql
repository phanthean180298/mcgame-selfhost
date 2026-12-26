SET local check_function_bodies = off;

ALTER TABLE "player"."auctions"
  DROP COLUMN "item_properties";

ALTER TABLE "player"."auction_bids"
  ADD COLUMN "refund_mail_id" bigint;

ALTER TABLE "player"."auctions"
  ADD COLUMN "item_type" integer NOT NULL;

ALTER TABLE "player"."auctions"
  ADD COLUMN "item" jsonb NOT NULL;

ALTER TABLE "player"."auctions"
  ADD COLUMN "fee" bigint NOT NULL DEFAULT 0;

ALTER TABLE "player"."auctions"
  ADD COLUMN "settled_at" timestamp WITH time zone;

ALTER TABLE "player"."auctions"
  ADD COLUMN "return_mail_id" bigint;

ALTER TABLE "player"."mail_attachments"
  ADD COLUMN "item" jsonb;

ALTER TABLE "player"."auctions"
  ALTER COLUMN "currency_type" SET NOT NULL;

ALTER TABLE "player"."auctions"
  ALTER COLUMN "status" SET NOT NULL;

ALTER TABLE "player"."auctions"
  ALTER COLUMN "buyout_price" SET DEFAULT 0;

ALTER TABLE "player"."auctions"
  ALTER COLUMN "buyout_price" SET NOT NULL;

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
      and "l"."reason" in ('trade', 'rpc:contribMoney')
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
    ) as "g" group by "g"."kind", "g"."template_id", "g"."item_id";
$function$;

CREATE OR REPLACE FUNCTION player.bid_auction (
  p_bidder  bigint,
  p_auction bigint,
  p_amount  bigint,
  p_buy     boolean,
  p_name    text
)
  RETURNS TABLE (
    mail_id      bigint,
    recipient_id bigint
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_auction "player"."auctions";
begin
    select * into v_auction from "player"."auctions" as "a" where "a"."id" = p_auction for update;
    if v_auction."id" is null or v_auction."status" <> 0 or v_auction."expires_at" <= now() then
        raise exception 'auction is not open' using errcode = 'P0001';
    end if;
    if v_auction."seller_id" = p_bidder then
        raise exception 'own auction' using errcode = 'P0001';
    end if;
    if p_buy and (v_auction."buyout_price" = 0 or p_amount is distinct from v_auction."buyout_price") then
        raise exception 'auction price changed' using errcode = 'P0001';
    end if;
    if not p_buy and (p_amount <= coalesce(v_auction."current_bid", v_auction."start_price")
        or (v_auction."buyout_price" > 0 and p_amount >= v_auction."buyout_price")) then
        raise exception 'auction price changed' using errcode = 'P0001';
    end if;

    perform set_config('mcgame.reason', 'auction:' || p_auction, true);
    update "player"."character_wallet" as "w"
    set "money" = "w"."money" - case when v_auction."currency_type" = 1 then p_amount else 0 end,
        "gold" = "w"."gold" - case when v_auction."currency_type" = 2 then p_amount else 0 end
    where "w"."character_id" = p_bidder
      and case when v_auction."currency_type" = 1 then "w"."money" else "w"."gold" end >= p_amount;
    if not found then
        raise exception 'not enough currency' using errcode = 'P0001';
    end if;
    return query select * from "player"."refund_auction_bid"(p_auction, p_name);
    insert into "player"."auction_bids" ("auction_id", "bidder_id", "bid_amount") values (p_auction, p_bidder, p_amount);
    update "player"."auctions" as "a"
    set "current_bid" = p_amount, "bidder_id" = p_bidder, "bid_count" = coalesce("a"."bid_count", 0) + 1
    where "a"."id" = p_auction;
    if p_buy then
        return query select * from "player"."close_sold_auction"(p_auction, p_name);
    end if;
end;
$function$;

CREATE OR REPLACE FUNCTION player.cancel_auction (
  p_seller  bigint,
  p_auction bigint,
  p_name    text
)
  RETURNS TABLE (
    mail_id      bigint,
    recipient_id bigint
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_auction "player"."auctions";
begin
    select * into v_auction from "player"."auctions" as "a" where "a"."id" = p_auction and "a"."seller_id" = p_seller for update;
    if v_auction."id" is null or v_auction."status" <> 0 then
        raise exception 'auction is not open' using errcode = 'P0001';
    end if;
    if v_auction."bidder_id" is not null then
        raise exception 'auction has a bid' using errcode = 'P0001';
    end if;
    return query select * from "player"."return_auction"(p_auction, 3, 'Đã hủy rao bán', p_name || ' được gửi trả lại cho bạn.');
end;
$function$;

CREATE OR REPLACE FUNCTION player.close_sold_auction (
  p_auction bigint,
  p_name    text
)
  RETURNS TABLE (
    mail_id      bigint,
    recipient_id bigint
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_sold "player"."auctions";
begin
    update "player"."auctions" as "a" set "status" = 1, "settled_at" = now()
    where "a"."id" = p_auction and "a"."status" = 0 and "a"."bidder_id" is not null
    returning * into v_sold;
    if v_sold."id" is null then
        raise exception 'auction is not open' using errcode = 'P0001';
    end if;
    return query
    select "player"."send_auction_mail"(v_sold."bidder_id", 'Đấu giá thành công', 'Bạn đã mua được ' || p_name || '. Vật phẩm được gửi kèm thư này.', 0, 0, v_sold."item"), v_sold."bidder_id"
    union all
    select "player"."send_auction_mail"(v_sold."seller_id", 'Rao bán thành công', p_name || ' của bạn đã được bán. Tiền bán được gửi kèm thư này.',
        case when v_sold."currency_type" = 1 then v_sold."current_bid" else 0 end, case when v_sold."currency_type" = 2 then v_sold."current_bid" else 0 end, null), v_sold."seller_id";
end;
$function$;

CREATE OR REPLACE FUNCTION player.list_auctions (
  p_seller  bigint,
  p_auction bigint,
  p_past    boolean,
  p_limit   integer
)
  RETURNS TABLE (
    id            bigint,
    seller_id     bigint,
    seller_name   text,
    bidder_id     bigint,
    bidder_name   text,
    currency_type integer,
    price         bigint,
    buyout_price  bigint,
    expires_at    timestamp with time zone,
    item          jsonb
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "a"."id", "a"."seller_id", "s"."name"::text, coalesce("a"."bidder_id", 0), coalesce("b"."name", '')::text, "a"."currency_type",
           coalesce("a"."current_bid", "a"."start_price"), "a"."buyout_price", "a"."expires_at", "a"."item"
    from "player"."auctions" as "a"
    join "player"."characters" as "s" on "s"."id" = "a"."seller_id"
    left join "player"."characters" as "b" on "b"."id" = "a"."bidder_id"
    where "a"."status" = 0 and ("a"."expires_at" <= now()) = p_past
      and (p_seller = 0 or "a"."seller_id" = p_seller) and (p_auction = 0 or "a"."id" = p_auction)
    order by "a"."expires_at", "a"."id"
    limit p_limit;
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
    item         jsonb
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "m"."id", coalesce("m"."sender_id", 0), "m"."sender_name"::text, "m"."recipient_id", "m"."title"::text,
           coalesce("m"."content", ''), coalesce("m"."money", 0), coalesce("m"."gold", 0)::bigint,
           coalesce("m"."attachments_claimed", false), "m"."read_at", "m"."created_at",
           coalesce("a"."template_id", 0), coalesce("a"."item_type", 0), coalesce("a"."stack_count", 0),
           coalesce("a"."is_bound", false), "a"."item"
    from "player"."mails" as "m"
    left join "player"."mail_attachments" as "a" on "a"."mail_id" = "m"."id" and "a"."slot_index" = 0
    where "m"."recipient_id" = p_recipient_id
      and (p_mail_id = 0 or "m"."id" = p_mail_id)
      and "m"."deleted_at" is null
      and "m"."expires_at" > now()
    order by "m"."created_at" desc, "m"."id" desc
    limit p_limit;
$function$;

CREATE OR REPLACE FUNCTION player.open_auction (
  p_seller    bigint,
  p_item      bigint,
  p_stack     integer,
  p_currency  integer,
  p_start     bigint,
  p_buyout    bigint,
  p_fee       bigint,
  p_fee_bound boolean,
  p_hours     integer,
  p_most      integer
)
  RETURNS bigint
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_item "player"."character_items";
    v_id bigint := nextval('"player"."auctions_id_seq"');
begin
    perform pg_advisory_xact_lock(hashtextextended('auction_seller:' || p_seller, 0));
    if (select count(*) from "player"."auctions" as "a" where "a"."seller_id" = p_seller and "a"."status" = 0) >= p_most then
        raise exception 'too many auctions' using errcode = 'P0001';
    end if;
    perform set_config('mcgame.reason', 'auction:' || v_id, true);
    delete from "player"."character_items" as "i"
    where "i"."id" = p_item and "i"."character_id" = p_seller and "i"."slot_type" = 0 and "i"."stack_count" = p_stack
      and not coalesce("i"."is_bound", false)
      and not exists (select 1 from "player"."item_souls" as "s" where "s"."item_id" = "i"."id")
    returning * into v_item;
    if v_item."id" is null then
        raise exception 'auction item changed' using errcode = 'P0001';
    end if;
    update "player"."character_wallet" as "w"
    set "money_bind" = "w"."money_bind" - case when p_fee_bound then p_fee else 0 end,
        "money" = "w"."money" - case when p_fee_bound then 0 else p_fee end
    where "w"."character_id" = p_seller and p_fee >= 0
      and case when p_fee_bound then "w"."money_bind" else "w"."money" end >= p_fee;
    if not found then
        raise exception 'not enough currency' using errcode = 'P0001';
    end if;
    insert into "player"."auctions" ("id", "seller_id", "template_id", "item_type", "stack_count", "item", "start_price", "buyout_price", "currency_type", "fee", "expires_at", "status")
    values (v_id, p_seller, v_item."template_id", v_item."item_type", v_item."stack_count", to_jsonb(v_item), p_start, p_buyout, p_currency, p_fee, now() + make_interval(hours => p_hours), 0);
    return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION player.refund_auction_bid (
  p_auction bigint,
  p_name    text
)
  RETURNS TABLE (
    mail_id      bigint,
    recipient_id bigint
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_bid record;
    v_mail bigint;
begin
    select "b"."id", "b"."bidder_id", "b"."bid_amount", "a"."currency_type" into v_bid
    from "player"."auction_bids" as "b" join "player"."auctions" as "a" on "a"."id" = "b"."auction_id"
    where "b"."auction_id" = p_auction and "b"."refund_mail_id" is null
    order by "b"."id" desc limit 1;
    if v_bid."id" is null then
        return;
    end if;
    v_mail := "player"."send_auction_mail"(v_bid."bidder_id", 'Trả lại tiền đấu giá', 'Đã có người ra giá cao hơn bạn cho ' || p_name || '. Số tiền bạn đã đặt được gửi trả lại.',
        case when v_bid."currency_type" = 1 then v_bid."bid_amount" else 0 end, case when v_bid."currency_type" = 2 then v_bid."bid_amount" else 0 end, null);
    update "player"."auction_bids" as "b" set "refund_mail_id" = v_mail where "b"."id" = v_bid."id";
    return query select v_mail, v_bid."bidder_id"::bigint;
end;
$function$;

CREATE OR REPLACE FUNCTION player.return_auction (
  p_auction bigint,
  p_status  integer,
  p_title   text,
  p_content text
)
  RETURNS TABLE (
    mail_id      bigint,
    recipient_id bigint
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_auction "player"."auctions";
    v_mail bigint;
begin
    update "player"."auctions" as "a" set "status" = p_status, "settled_at" = now()
    where "a"."id" = p_auction and "a"."status" = 0 and "a"."bidder_id" is null
    returning * into v_auction;
    if v_auction."id" is null then
        raise exception 'auction is not open' using errcode = 'P0001';
    end if;
    v_mail := "player"."send_auction_mail"(v_auction."seller_id", p_title, p_content, 0, 0, v_auction."item");
    update "player"."auctions" as "a" set "return_mail_id" = v_mail where "a"."id" = p_auction;
    return query select v_mail, v_auction."seller_id";
end;
$function$;

CREATE OR REPLACE FUNCTION player.send_auction_mail (
  p_recipient bigint,
  p_title     text,
  p_content   text,
  p_money     bigint,
  p_gold      bigint,
  p_item      jsonb
)
  RETURNS bigint
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_id bigint;
begin
    insert into "player"."mails" ("sender_name", "recipient_id", "title", "content", "money", "gold", "has_attachments", "expires_at")
    values ('Quản Lý Đấu Giá', p_recipient, p_title, p_content, p_money, p_gold, p_item is not null, now() + interval '30 days')
    returning "id" into v_id;
    if p_item is not null then
        insert into "player"."mail_attachments" ("mail_id", "slot_index", "template_id", "item_type", "stack_count", "is_bound", "item")
        values (v_id, 0, (p_item ->> 'template_id')::integer, (p_item ->> 'item_type')::integer, (p_item ->> 'stack_count')::integer, false, p_item);
    end if;
    return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION player.settle_auction (
  p_auction bigint,
  p_name    text
)
  RETURNS TABLE (
    mail_id      bigint,
    recipient_id bigint
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_auction "player"."auctions";
begin
    select * into v_auction from "player"."auctions" as "a"
    where "a"."id" = p_auction and "a"."status" = 0 and "a"."expires_at" <= now() for update skip locked;
    if v_auction."id" is null then
        return;
    end if;
    if v_auction."bidder_id" is not null then
        return query select * from "player"."close_sold_auction"(p_auction, p_name);
    else
        return query select * from "player"."return_auction"(p_auction, 2, 'Hết thời gian rao bán', 'Không có ai ra giá cho ' || p_name || '. Vật phẩm được gửi trả lại cho bạn.');
    end if;
end;
$function$;

ALTER TABLE "player"."auction_bids"
  ADD CONSTRAINT "auction_bids_amount" CHECK ((bid_amount > 0));

ALTER TABLE "player"."auctions"
  ADD CONSTRAINT "auctions_prices" CHECK (((start_price > 0) AND ((buyout_price = 0) OR (buyout_price >= start_price))));

CREATE INDEX idx_auction_bids_bidder ON player.auction_bids USING btree (bidder_id, created_at);

GRANT EXECUTE ON FUNCTION "player"."bid_auction"(bigint, bigint, bigint, boolean, text) TO PUBLIC, "game_server";

GRANT EXECUTE ON FUNCTION "player"."cancel_auction"(bigint, bigint, text) TO PUBLIC, "game_server";

GRANT EXECUTE ON FUNCTION "player"."close_sold_auction"(bigint, text) TO PUBLIC, "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_auctions"(bigint, bigint, boolean, integer) TO PUBLIC, "game_server";

GRANT EXECUTE ON FUNCTION "player"."list_mails_with_items"(bigint, bigint, integer) TO PUBLIC, "game_server";

GRANT EXECUTE ON FUNCTION "player"."open_auction"(bigint, bigint, integer, integer, bigint, bigint, bigint, boolean, integer, integer) TO PUBLIC, "game_server";

GRANT EXECUTE ON FUNCTION "player"."refund_auction_bid"(bigint, text) TO PUBLIC, "game_server";

GRANT EXECUTE ON FUNCTION "player"."return_auction"(bigint, integer, text, text) TO PUBLIC, "game_server";

GRANT EXECUTE ON FUNCTION "player"."send_auction_mail"(bigint, text, text, bigint, bigint, jsonb) TO PUBLIC, "game_server";

GRANT EXECUTE ON FUNCTION "player"."settle_auction"(bigint, text) TO PUBLIC, "game_server";
