SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION player.park_traded_items(p_from bigint, p_items jsonb)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
    with "wanted" as (
        select "id", row_number() over (order by "id") as "place"
        from jsonb_to_recordset(p_items) as "r"("id" bigint)
    )
    update "player"."character_items" as "i"
    set "slot_index" = -1000000 - "w"."place"
    from "wanted" as "w"
    where "i"."id" = "w"."id"
      and "i"."character_id" = p_from
      and "i"."slot_type" = 0
      and not coalesce("i"."is_bound", false);
$function$
;

CREATE OR REPLACE FUNCTION player.execute_trade(p_character1 bigint, p_character2 bigint, p_money1 bigint, p_gold1 bigint, p_items1 jsonb, p_money2 bigint, p_gold2 bigint, p_items2 jsonb, p_pets1 bigint[] DEFAULT '{}'::bigint[], p_pets2 bigint[] DEFAULT '{}'::bigint[])
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
    v_paid integer;
    v_items1 jsonb;
    v_items2 jsonb;
    v_pets1 jsonb;
    v_pets2 jsonb;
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

    perform "player"."park_traded_items"(p_character1, p_items1);
    perform "player"."park_traded_items"(p_character2, p_items2);
    v_items1 := "player"."move_traded_items"(p_character1, p_character2, p_items1);
    v_items2 := "player"."move_traded_items"(p_character2, p_character1, p_items2);

    v_pets1 := "player"."move_traded_pets"(p_character1, p_character2, p_pets1);
    v_pets2 := "player"."move_traded_pets"(p_character2, p_character1, p_pets2);

    insert into "player"."trade_logs" (
        "character1_id", "character2_id", "player1_name", "player2_name",
        "items_exchanged", "money_exchanged"
    )
    select p_character1, p_character2, "c1"."name", "c2"."name",
           jsonb_build_object('from1', v_items1, 'from2', v_items2, 'pets1', v_pets1, 'pets2', v_pets2),
           jsonb_build_object('money1', p_money1, 'gold1', p_gold1, 'money2', p_money2, 'gold2', p_gold2)
    from "player"."characters" as "c1", "player"."characters" as "c2"
    where "c1"."id" = p_character1 and "c2"."id" = p_character2
    returning "id" into v_log_id;

    return v_log_id;
end;
$function$
;

GRANT EXECUTE ON FUNCTION "player"."park_traded_items"(bigint, jsonb) TO "game_server";
