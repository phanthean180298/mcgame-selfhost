SET local check_function_bodies = off;

CREATE TABLE "player"."character_daily_counts" (
  "character_id" bigint  NOT NULL,
  "day"          date    NOT NULL,
  "kind"         text    NOT NULL,
  "done"         integer NOT NULL DEFAULT 0,
  CONSTRAINT "character_daily_counts_done_check" CHECK ((done >= 0)),
  CONSTRAINT "character_daily_counts_kind_check" CHECK (((length(kind) >= 1) AND (length(kind) <= 40))),
  CONSTRAINT "character_daily_counts_pkey" PRIMARY KEY (character_id, day, kind)
);

CREATE OR REPLACE FUNCTION player.add_daily_count (
  p_character_id bigint,
  p_day          date,
  p_kind         text,
  p_step         integer
)
  RETURNS integer
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    insert into "player"."character_daily_counts" as "c" ("character_id", "day", "kind", "done")
    values (p_character_id, p_day, p_kind, p_step)
    on conflict ("character_id", "day", "kind") do update set "done" = "c"."done" + excluded."done"
    returning "done";
$function$;

CREATE OR REPLACE FUNCTION player.list_daily_counts (
  p_character_id bigint,
  p_day          date
)
  RETURNS SETOF player.character_daily_counts
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select * from "player"."character_daily_counts"
    where "character_id" = p_character_id and "day" = p_day;
$function$;

CREATE OR REPLACE FUNCTION player.move_daily_count (
  p_character_id bigint,
  p_day          date,
  p_kind         text,
  p_from         integer,
  p_to           integer
)
  RETURNS boolean
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    with "moved" as (
        insert into "player"."character_daily_counts" as "c" ("character_id", "day", "kind", "done")
        select p_character_id, p_day, p_kind, p_to
        where p_from = 0 or exists (
            select 1 from "player"."character_daily_counts" as "e"
            where "e"."character_id" = p_character_id and "e"."day" = p_day and "e"."kind" = p_kind)
        on conflict ("character_id", "day", "kind") do update set "done" = excluded."done"
        where "c"."done" = p_from
        returning 1
    )
    select exists (select 1 from "moved");
$function$;

ALTER TABLE "player"."character_daily_counts"
  ADD CONSTRAINT "character_daily_counts_character_id_fkey" FOREIGN KEY (character_id) REFERENCES player.characters(id) ON DELETE CASCADE;

GRANT EXECUTE ON FUNCTION "player"."add_daily_count"(bigint, date, text, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."add_daily_count"(bigint, date, text, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."add_daily_count"(bigint, date, text, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."list_daily_counts"(bigint, date) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."list_daily_counts"(bigint, date) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."list_daily_counts"(bigint, date) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."move_daily_count"(bigint, date, text, integer, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."move_daily_count"(bigint, date, text, integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."move_daily_count"(bigint, date, text, integer, integer) TO "postgres";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_daily_counts" TO "game_server";
