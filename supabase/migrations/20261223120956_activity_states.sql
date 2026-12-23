SET local check_function_bodies = off;

CREATE TABLE "player"."character_activity_states" (
  "character_id" bigint                   NOT NULL,
  "activity"     text                     NOT NULL,
  "version"      integer                  NOT NULL DEFAULT 1,
  "state"        jsonb                    NOT NULL DEFAULT '{}'::jsonb,
  "updated_at"   timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "character_activity_states_activity_check" CHECK (((length(activity) >= 1) AND (length(activity) <= 40))),
  CONSTRAINT "character_activity_states_pkey" PRIMARY KEY (character_id, activity)
);

CREATE OR REPLACE FUNCTION player.get_activity_state (
  p_character_id bigint,
  p_activity     text
)
  RETURNS SETOF player.character_activity_states
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select * from "player"."character_activity_states"
    where "character_id" = p_character_id and "activity" = p_activity;
$function$;

CREATE OR REPLACE FUNCTION player.save_activity_state (
  p_character_id bigint,
  p_activity     text,
  p_version      integer,
  p_state        jsonb
)
  RETURNS boolean
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    with "saved" as (
        insert into "player"."character_activity_states" as "s" ("character_id", "activity", "version", "state")
        select p_character_id, p_activity, 1, p_state
        where p_version = 0 or exists (
            select 1 from "player"."character_activity_states" as "e"
            where "e"."character_id" = p_character_id and "e"."activity" = p_activity)
        on conflict ("character_id", "activity") do update
        set "version" = "s"."version" + 1, "state" = excluded."state", "updated_at" = now()
        where "s"."version" = p_version
        returning 1
    )
    select exists (select 1 from "saved");
$function$;

ALTER TABLE "player"."character_activity_states"
  ADD CONSTRAINT "character_activity_states_character_id_fkey" FOREIGN KEY (character_id) REFERENCES player.characters(id) ON DELETE CASCADE;

GRANT EXECUTE ON FUNCTION "player"."get_activity_state"(bigint, text) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."get_activity_state"(bigint, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."get_activity_state"(bigint, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."save_activity_state"(bigint, text, integer, jsonb) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."save_activity_state"(bigint, text, integer, jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."save_activity_state"(bigint, text, integer, jsonb) TO "postgres";
