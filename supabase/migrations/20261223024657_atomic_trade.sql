SET local check_function_bodies = off;

DROP INDEX "player"."idx_trade_logs_player1";

DROP INDEX "player"."idx_trade_logs_player2";

ALTER TABLE "player"."trade_logs"
  DROP COLUMN "player1_id";

ALTER TABLE "player"."trade_logs"
  DROP COLUMN "player2_id";

ALTER TABLE "player"."trade_logs"
  ADD COLUMN "character1_id" bigint NOT NULL;

ALTER TABLE "player"."trade_logs"
  ADD COLUMN "character2_id" bigint NOT NULL;

CREATE OR REPLACE FUNCTION player.execute_trade (
  p_character1 bigint,
  p_character2 bigint,
  p_money1     bigint,
  p_gold1      bigint,
  p_items1     jsonb,
  p_money2     bigint,
  p_gold2      bigint,
  p_items2     jsonb
)
  RETURNS bigint
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_paid integer;
    v_items1 jsonb;
    v_items2 jsonb;
    v_log_id bigint;
begin
    if p_character1 = p_character2 or least(p_money1, p_gold1, p_money2, p_gold2) < 0 then
        raise exception 'invalid trade' using errcode = 'P0001';
    end if;

    perform 1
    from "player"."character_wallet"
    where "character_id" in (p_character1, p_character2)
    order by "character_id"
    for update;

    with "sides"("character_id", "give_money", "give_gold", "get_money", "get_gold") as (
        values (p_character1, p_money1, p_gold1, p_money2, p_gold2),
               (p_character2, p_money2, p_gold2, p_money1, p_gold1)
    ), "paid" as (
        update "player"."character_wallet" as "w"
        set "money" = "w"."money" - "s"."give_money" + "s"."get_money",
            "gold" = "w"."gold" - "s"."give_gold" + "s"."get_gold"
        from "sides" as "s"
        where "w"."character_id" = "s"."character_id"
          and "w"."money" >= "s"."give_money"
          and "w"."gold" >= "s"."give_gold"
        returning 1
    )
    select count(*) into v_paid from "paid";
    if v_paid <> 2 then
        raise exception 'not enough currency' using errcode = 'P0001';
    end if;

    v_items1 := "player"."move_traded_items"(p_character1, p_character2, p_items1);
    v_items2 := "player"."move_traded_items"(p_character2, p_character1, p_items2);

    insert into "player"."trade_logs" (
        "character1_id", "character2_id", "player1_name", "player2_name",
        "items_exchanged", "money_exchanged"
    )
    select p_character1, p_character2, "c1"."name", "c2"."name",
           jsonb_build_object('from1', v_items1, 'from2', v_items2),
           jsonb_build_object('money1', p_money1, 'gold1', p_gold1, 'money2', p_money2, 'gold2', p_gold2)
    from "player"."characters" as "c1", "player"."characters" as "c2"
    where "c1"."id" = p_character1 and "c2"."id" = p_character2
    returning "id" into v_log_id;

    return v_log_id;
end;
$function$;

CREATE OR REPLACE FUNCTION player.move_traded_items (
  p_from  bigint,
  p_to    bigint,
  p_items jsonb
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_moved jsonb;
begin
    with "wanted" as (
        select "id", "slot"
        from jsonb_to_recordset(p_items) as "r"("id" bigint, "slot" integer)
    ), "moved" as (
        update "player"."character_items" as "i"
        set "character_id" = p_to,
            "slot_index" = "w"."slot",
            "updated_at" = now()
        from "wanted" as "w"
        where "i"."id" = "w"."id"
          and "i"."character_id" = p_from
          and "i"."slot_type" = 0
          and not coalesce("i"."is_bound", false)
        returning "i"."id", "i"."template_id", "i"."stack_count"
    )
    select coalesce(jsonb_agg(to_jsonb("moved")), '[]'::jsonb) into v_moved from "moved";

    if jsonb_array_length(v_moved) <> jsonb_array_length(p_items) then
        raise exception 'trade item changed' using errcode = 'P0001';
    end if;
    return v_moved;
end;
$function$;

CREATE OR REPLACE FUNCTION player.save_character_currencies (
  p_character_id bigint,
  p_amounts      jsonb
)
  RETURNS void
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    insert into "player"."character_currencies" as "c" ("character_id", "currency_type", "amount", "season", "updated_at")
    select p_character_id, "r"."type", "r"."amount", 0, now()
    from jsonb_to_recordset(p_amounts) as "r"("type" integer, "amount" bigint, "always" boolean)
    where "r"."amount" > 0
       or "r"."always"
       or exists (
           select 1
           from "player"."character_currencies" as "e"
           where "e"."character_id" = p_character_id
             and "e"."currency_type" = "r"."type"
             and "e"."season" = 0
       )
    on conflict ("character_id", "currency_type", "season")
    do update set "amount" = excluded."amount", "updated_at" = now()
    where "c"."amount" is distinct from excluded."amount";
$function$;

CREATE INDEX idx_trade_logs_character1 ON player.trade_logs USING btree (character1_id, created_at DESC);

CREATE INDEX idx_trade_logs_character2 ON player.trade_logs USING btree (character2_id, created_at DESC);
