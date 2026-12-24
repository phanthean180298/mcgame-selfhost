SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION player.upsert_character_awaken_progression (
  p_character_id       bigint,
  p_awaken_level       integer,
  p_awaken_points      integer,
  p_awaken_points_used integer
)
  RETURNS boolean
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    with upd as (
        update "player"."character_progression"
        set awaken_level = p_awaken_level, awaken_points = p_awaken_points, awaken_points_used = p_awaken_points_used
        where character_id = p_character_id
        returning 1
    )
    select exists (select 1 from upd);
$function$;

GRANT EXECUTE ON FUNCTION "player"."upsert_character_awaken_progression"(bigint, integer, integer, integer) TO "game_server";
