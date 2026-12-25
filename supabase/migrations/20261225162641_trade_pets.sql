SET local check_function_bodies = off;

DROP FUNCTION "player"."execute_trade"(bigint, bigint, bigint, bigint, jsonb, bigint, bigint, jsonb);

CREATE OR REPLACE FUNCTION player.execute_trade (
  p_character1 bigint,
  p_character2 bigint,
  p_money1     bigint,
  p_gold1      bigint,
  p_items1     jsonb,
  p_money2     bigint,
  p_gold2      bigint,
  p_items2     jsonb,
  p_pets1      bigint[] DEFAULT '{}'::bigint[],
  p_pets2      bigint[] DEFAULT '{}'::bigint[]
)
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
$function$;

CREATE OR REPLACE FUNCTION player.move_traded_pets (
  p_from bigint,
  p_to   bigint,
  p_pets bigint[]
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_moved jsonb;
begin
    with "moved" as (
        update "player"."character_pets" as "p"
        set "character_id" = "p_to", "updated_at" = now()
        where "p"."id" = any("p_pets")
          and "p"."character_id" = "p_from"
          and not coalesce("p"."is_following", false)
          and not coalesce("p"."is_mounting", false)
        returning "p"."id", "p"."template_id", "p"."level"
    )
    select coalesce(jsonb_agg(to_jsonb("moved")), '[]'::jsonb) into v_moved from "moved";
    if jsonb_array_length(v_moved) <> cardinality("p_pets") then
        raise exception 'trade pet changed' using errcode = 'P0001';
    end if;
    return v_moved;
end;
$function$;

REVOKE ALL ON FUNCTION "player"."execute_trade"(bigint, bigint, bigint, bigint, jsonb, bigint, bigint, jsonb, bigint[], bigint[]) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."execute_trade"(bigint, bigint, bigint, bigint, jsonb, bigint, bigint, jsonb, bigint[], bigint[]) TO "game_server";

REVOKE ALL ON FUNCTION "player"."execute_trade"(bigint, bigint, bigint, bigint, jsonb, bigint, bigint, jsonb, bigint[], bigint[]) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."execute_trade"(bigint, bigint, bigint, bigint, jsonb, bigint, bigint, jsonb, bigint[], bigint[]) TO "postgres";

REVOKE ALL ON FUNCTION "player"."move_traded_pets"(bigint, bigint, bigint[]) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."move_traded_pets"(bigint, bigint, bigint[]) TO "game_server";

REVOKE ALL ON FUNCTION "player"."move_traded_pets"(bigint, bigint, bigint[]) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."move_traded_pets"(bigint, bigint, bigint[]) TO "postgres";
