SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION player.top_activity_scores (
  p_board  text,
  p_period text,
  p_lowest boolean,
  p_limit  integer
)
  RETURNS TABLE (
    character_id bigint,
    name         text,
    score        bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "s"."character_id", "c"."name"::text, ("s"."state" ->> 'score')::bigint as "score"
    from "player"."character_activity_states" as "s"
    join "player"."characters" as "c" on "c"."id" = "s"."character_id"
    where "s"."activity" = p_board
      and "s"."state" ->> 'period' = p_period
      and ("s"."state" ->> 'score')::bigint > 0
    order by
        case when p_lowest then ("s"."state" ->> 'score')::bigint end asc,
        case when not p_lowest then ("s"."state" ->> 'score')::bigint end desc,
        "s"."updated_at" asc
    limit least(greatest(p_limit, 1), 100);
$function$;

CREATE INDEX character_activity_states_activity_idx ON player.character_activity_states USING btree (activity);

GRANT EXECUTE ON FUNCTION "player"."top_activity_scores"(text, text, boolean, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."top_activity_scores"(text, text, boolean, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."top_activity_scores"(text, text, boolean, integer) TO "postgres";
