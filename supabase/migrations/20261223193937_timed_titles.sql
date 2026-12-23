SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION player.grant_title_until (
  p_character_id bigint,
  p_title_id     integer,
  p_until        timestamp with time zone
)
  RETURNS void
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    insert into "player"."character_titles" ("character_id", "title_id", "is_active", "expires_at")
    values (p_character_id, p_title_id, false, p_until)
    on conflict ("character_id", "title_id") do update set "expires_at" = excluded."expires_at";
$function$;

GRANT EXECUTE ON FUNCTION "player"."grant_title_until"(bigint, integer, timestamp WITH time zone) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."grant_title_until"(bigint, integer, timestamp WITH time zone) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."grant_title_until"(bigint, integer, timestamp WITH time zone) TO "postgres";
