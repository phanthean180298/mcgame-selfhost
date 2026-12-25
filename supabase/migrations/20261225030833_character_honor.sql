SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION player.save_character_honor (
  p_character_id bigint,
  p_honor        bigint
)
  RETURNS boolean
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    with upd as (
        update "player"."character_wallet"
        set honor = p_honor
        where character_id = p_character_id and honor is distinct from p_honor
        returning 1
    )
    select exists (select 1 from upd);
$function$;

GRANT EXECUTE ON FUNCTION "player"."save_character_honor"(bigint, bigint) TO "game_server";
