SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION player.ranking_board (
  p_category text,
  p_limit    integer
)
  RETURNS TABLE (
    character_id bigint,
    name         text,
    guild        text,
    value        bigint
  )
  LANGUAGE plpgsql
  STABLE
  SET search_path TO ''
  AS $function$
#variable_conflict use_column
begin
    return query
    with "score" as (
        select "p"."character_id" as "id", "p"."level"::bigint as "main", "p"."experience" as "tie"
        from "player"."character_progression" as "p" where p_category = 'exp'
        union all
        select "w"."character_id", case p_category when 'money' then "w"."money" else "w"."pop" end, 0
        from "player"."character_wallet" as "w" where p_category in ('money', 'pop')
        union all
        select "a"."character_id", sum("t"."award")::bigint, 0
        from "player"."character_achievements" as "a"
        join "data"."data_tbl_achievement" as "t" on "t"."id" = "a"."achievement_id"
        where p_category = 'achPoint' and "a"."is_completed"
        group by "a"."character_id"
    )
    select "c"."id", "c"."name"::text, coalesce("g"."name", '')::text, "s"."main"
    from "score" as "s"
    join "player"."characters" as "c" on "c"."id" = "s"."id"
    join "public"."accounts" as "u" on "u"."id" = "c"."account_id"
    left join "player"."guilds" as "g" on "g"."id" = "c"."guild_id"
    where "s"."main" > 0 and coalesce("c"."gm_level", 0) = 0
      and not (coalesce("u"."is_banned", false) and ("u"."ban_expiry" is null or "u"."ban_expiry" > now()))
    order by "s"."main" desc, "s"."tie" desc, "c"."id"
    limit p_limit;
end;
$function$;

GRANT EXECUTE ON FUNCTION "player"."ranking_board"(text, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."ranking_board"(text, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."ranking_board"(text, integer) TO "postgres";
