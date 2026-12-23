SET local check_function_bodies = off;

CREATE TABLE "player"."gm_action_log" (
  "id"          bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "actor"       text                     NOT NULL,
  "source"      text                     NOT NULL,
  "action"      text                     NOT NULL,
  "target_id"   bigint,
  "payload"     jsonb                    NOT NULL DEFAULT '{}'::jsonb,
  "reason"      text,
  "succeeded"   boolean,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  "finished_at" timestamp with time zone,
  CONSTRAINT "gm_action_log_pkey" PRIMARY KEY (id)
);

ALTER TABLE "player"."gm_action_log"
  ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION player.finish_gm_action (
  p_id        bigint,
  p_succeeded boolean
)
  RETURNS void
  LANGUAGE sql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
    update "player"."gm_action_log" set "succeeded" = p_succeeded, "finished_at" = now()
    where "id" = p_id and "finished_at" is null;
$function$;

CREATE OR REPLACE FUNCTION player.record_gm_action (
  p_actor     text,
  p_source    text,
  p_action    text,
  p_target_id bigint,
  p_payload   jsonb,
  p_reason    text
)
  RETURNS bigint
  LANGUAGE sql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
    insert into "player"."gm_action_log" ("actor", "source", "action", "target_id", "payload", "reason")
    values (p_actor, p_source, p_action, nullif(p_target_id, 0), coalesce(p_payload, '{}'::jsonb), nullif(p_reason, ''))
    returning "id";
$function$;

CREATE INDEX idx_gm_action_log_target ON player.gm_action_log USING btree (target_id, created_at DESC);

CREATE INDEX idx_gm_action_log_time ON player.gm_action_log USING btree (created_at DESC);

REVOKE ALL ON FUNCTION "player"."check_currency_ledger"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "player"."check_currency_ledger"() FROM "service_role";

GRANT EXECUTE ON FUNCTION "player"."check_currency_ledger"() TO "service_role";

REVOKE ALL ON FUNCTION "player"."currency_report"(timestamp WITH time zone, timestamp WITH time zone) FROM PUBLIC;

REVOKE ALL ON FUNCTION "player"."currency_report"(timestamp WITH time zone, timestamp WITH time zone) FROM "service_role";

GRANT EXECUTE ON FUNCTION "player"."currency_report"(timestamp WITH time zone, timestamp WITH time zone) TO "service_role";

REVOKE ALL ON FUNCTION "player"."finish_gm_action"(bigint, boolean) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."finish_gm_action"(bigint, boolean) TO "game_server";

REVOKE ALL ON FUNCTION "player"."finish_gm_action"(bigint, boolean) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."finish_gm_action"(bigint, boolean) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."finish_gm_action"(bigint, boolean) TO "service_role";

REVOKE ALL ON FUNCTION "player"."record_gm_action"(text, text, text, bigint, jsonb, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "player"."record_gm_action"(text, text, text, bigint, jsonb, text) TO "game_server";

REVOKE ALL ON FUNCTION "player"."record_gm_action"(text, text, text, bigint, jsonb, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."record_gm_action"(text, text, text, bigint, jsonb, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."record_gm_action"(text, text, text, bigint, jsonb, text) TO "service_role";

GRANT SELECT, USAGE ON SEQUENCE "player"."gm_action_log_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."gm_action_log_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "player"."gm_action_log_id_seq" TO "postgres";

REVOKE ALL ON TABLE "player"."currency_ledger" FROM "service_role";

GRANT SELECT ON TABLE "player"."currency_ledger" TO "service_role";

GRANT SELECT ON TABLE "player"."gm_action_log" TO "service_role";

REVOKE ALL ON TABLE "player"."item_ledger" FROM "service_role";

GRANT SELECT ON TABLE "player"."item_ledger" TO "service_role";
