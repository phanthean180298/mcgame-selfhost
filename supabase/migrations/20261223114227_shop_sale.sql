SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION player.sell_bag_item (
  p_character_id bigint,
  p_item_id      bigint,
  p_stack_count  integer,
  p_money        bigint,
  p_money_bind   bigint
)
  RETURNS boolean
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
begin
    if p_money < 0 or p_money_bind < 0 or p_money + p_money_bind <= 0 then
        raise exception 'sale price is not valid' using errcode = 'P0001';
    end if;
    delete from "player"."character_items" as "i"
    where "i"."id" = p_item_id and "i"."character_id" = p_character_id
      and "i"."slot_type" = 0 and "i"."stack_count" = p_stack_count;
    if not found then
        return false;
    end if;
    update "player"."character_wallet" as "w"
    set "money" = "w"."money" + p_money, "money_bind" = "w"."money_bind" + p_money_bind
    where "w"."character_id" = p_character_id;
    if not found then
        raise exception 'wallet not found' using errcode = 'P0001';
    end if;
    return true;
end;
$function$;

GRANT EXECUTE ON FUNCTION "player"."sell_bag_item"(bigint, bigint, integer, bigint, bigint) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."sell_bag_item"(bigint, bigint, integer, bigint, bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."sell_bag_item"(bigint, bigint, integer, bigint, bigint) TO "postgres";
