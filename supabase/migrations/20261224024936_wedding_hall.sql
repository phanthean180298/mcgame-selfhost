SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION player.hold_wedding (
  p_marriage_id bigint,
  p_venue       integer
)
  RETURNS boolean
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
  with held as (
    update "player"."marriages" m
    set wedding_venue = p_venue, wedding_date = now()
    where m.id = p_marriage_id and m.divorced_at is null and m.wedding_venue is null
    returning 1
  )
  select exists(select 1 from held);
$function$;

CREATE OR REPLACE FUNCTION player.is_wedding_held (
  p_marriage_id bigint
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  select exists(select 1 from "player"."marriages" m where m.id = p_marriage_id and m.wedding_venue is not null);
$function$;

REVOKE ALL ON FUNCTION "player"."hold_wedding"(bigint, integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."hold_wedding"(bigint, integer) TO "game_server";

REVOKE ALL ON FUNCTION "player"."is_wedding_held"(bigint) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."is_wedding_held"(bigint) TO "game_server";
