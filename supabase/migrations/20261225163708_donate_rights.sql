SET local check_function_bodies = off;

REVOKE ALL ON FUNCTION "public"."lock_donate_account"(uuid) FROM "game_server";

REVOKE ALL ON FUNCTION "public"."move_donate"(uuid, bigint, text, bigint, text, text) FROM "game_server";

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
  SECURITY DEFINER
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
  SECURITY DEFINER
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

CREATE OR REPLACE FUNCTION player.exchange_coin (
  p_character_id bigint,
  p_coin         bigint,
  p_gold         bigint,
  p_request      text
)
  RETURNS text
  LANGUAGE plpgsql
  SECURITY DEFINER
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

ALTER TABLE "public"."donate_purchases"
  ADD CONSTRAINT "donate_purchases_price_check" CHECK ((price > 0));

REVOKE ALL ON TABLE "public"."coin_exchanges" FROM "game_server";

GRANT SELECT ON TABLE "public"."coin_exchanges" TO "game_server";

REVOKE ALL ON TABLE "public"."coin_milestone_claims" FROM "game_server";

GRANT SELECT ON TABLE "public"."coin_milestone_claims" TO "game_server";

REVOKE ALL ON TABLE "public"."donate_accounts" FROM "game_server";

GRANT SELECT ON TABLE "public"."donate_accounts" TO "game_server";

REVOKE ALL ON TABLE "public"."donate_ledger" FROM "game_server";

GRANT SELECT ON TABLE "public"."donate_ledger" TO "game_server";

REVOKE ALL ON TABLE "public"."donate_purchases" FROM "game_server";

GRANT SELECT ON TABLE "public"."donate_purchases" TO "game_server";
