SET local check_function_bodies = off;

ALTER TABLE "public"."giftcode_redemptions"
  DROP CONSTRAINT "giftcode_redemptions_character_id_fkey";

ALTER TABLE "public"."giftcode_redemptions"
  ADD COLUMN "account_id" uuid NOT NULL;

CREATE OR REPLACE FUNCTION player.gift_code_rewards (
  p_code text
)
  RETURNS TABLE (
    reward_type text,
    amount      bigint,
    item_id     integer
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "r"."reward_type", "r"."amount",
           case when "r"."payload" ->> 'item_id' ~ '^[0-9]{1,9}$' then ("r"."payload" ->> 'item_id')::integer else 0 end
    from "public"."giftcode_codes" as "c"
    join "public"."giftcode_rewards" as "r" on "r"."campaign_id" = "c"."campaign_id"
    where "c"."code_norm" = lower(p_code)
    order by "r"."sort_order", "r"."id";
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
        where "r"."code_id" = v_code."id" and "r"."account_id" = v_account_id
    ) or (v_campaign."max_uses_per_player" > 0 and (
        select count(*) from "public"."giftcode_redemptions" as "r"
        where "r"."campaign_id" = v_campaign."id" and "r"."account_id" = v_account_id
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

CREATE UNIQUE INDEX giftcode_redemptions_code_account_key ON public.giftcode_redemptions USING btree (code_id, account_id);

CREATE INDEX idx_giftcode_redemptions_campaign_account ON public.giftcode_redemptions USING btree (campaign_id, account_id);

GRANT EXECUTE ON FUNCTION "player"."gift_code_rewards"(text) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."gift_code_rewards"(text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."gift_code_rewards"(text) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."redeem_gift_code"(bigint, text, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."redeem_gift_code"(bigint, text, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."redeem_gift_code"(bigint, text, integer) TO "postgres";
