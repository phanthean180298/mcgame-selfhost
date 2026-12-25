SET local check_function_bodies = off;

ALTER TABLE "player"."character_resources"
  ADD COLUMN "vigor_day" date;

CREATE OR REPLACE FUNCTION player.refill_character_vigor (
  p_character_id bigint,
  p_day          date
)
  RETURNS boolean
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    with upd as (
        update "player"."character_resources"
        set vigor = max_vigor, vigor_day = p_day
        where character_id = p_character_id and (vigor_day is null or vigor_day < p_day)
        returning 1
    )
    select exists (select 1 from upd);
$function$;

CREATE OR REPLACE FUNCTION player.save_character_vigor (
  p_character_id bigint,
  p_vigor        integer
)
  RETURNS boolean
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    with upd as (
        update "player"."character_resources"
        set vigor = greatest(0, least(p_vigor, max_vigor))
        where character_id = p_character_id
          and vigor is distinct from greatest(0, least(p_vigor, max_vigor))
        returning 1
    )
    select exists (select 1 from upd);
$function$;

GRANT EXECUTE ON FUNCTION "player"."refill_character_vigor"(bigint, date) TO "game_server";

GRANT EXECUTE ON FUNCTION "player"."save_character_vigor"(bigint, integer) TO "game_server";
