set check_function_bodies = off;

CREATE OR REPLACE FUNCTION player.spend_character_daily_act_points(p_character_id bigint, p_day date, p_points integer)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO ''
AS $function$
    with upd as (
        update "player"."character_daily_act"
        set "vitality_points" = "vitality_points" - p_points,
            "updated_at" = now()
        where "character_id" = p_character_id
          and "day" = p_day
          and p_points > 0
          and "vitality_points" >= p_points
        returning 1
    )
    select exists(select 1 from upd);
$function$
;

REVOKE ALL ON FUNCTION player.spend_character_daily_act_points(bigint, date, integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION player.spend_character_daily_act_points(bigint, date, integer) TO "game_server", "service_role";
