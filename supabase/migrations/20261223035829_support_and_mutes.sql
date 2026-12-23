SET local check_function_bodies = off;

CREATE TABLE "player"."chat_mutes" (
  "account_id"  uuid                     NOT NULL,
  "muted_until" timestamp with time zone NOT NULL,
  "reason"      text                     NOT NULL,
  "created_by"  text                     NOT NULL,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "chat_mutes_pkey" PRIMARY KEY (account_id)
);

ALTER TABLE "player"."chat_mutes"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "player"."support_requests" (
  "id"                    bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "account_id"            uuid                     NOT NULL,
  "character_id"          bigint                   NOT NULL,
  "character_name"        text                     NOT NULL,
  "kind"                  text                     NOT NULL,
  "message"               text                     NOT NULL,
  "reported_character_id" bigint,
  "reported_name"         text,
  "status"                text                     NOT NULL DEFAULT 'open'::text,
  "answer"                text,
  "answered_by"           text,
  "created_at"            timestamp with time zone NOT NULL DEFAULT now(),
  "answered_at"           timestamp with time zone,
  CONSTRAINT "support_requests_kind_check" CHECK ((kind = ANY (ARRAY['question'::text, 'report'::text]))),
  CONSTRAINT "support_requests_message_check" CHECK (((char_length(message) >= 1) AND (char_length(message) <= 1000))),
  CONSTRAINT "support_requests_pkey" PRIMARY KEY (id),
  CONSTRAINT "support_requests_status_check" CHECK ((status = ANY (ARRAY['open'::text, 'answered'::text])))
);

ALTER TABLE "player"."support_requests"
  ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION player.answer_support_request (
  p_request_id bigint,
  p_answer     text,
  p_actor      text,
  p_days       integer
)
  RETURNS TABLE (
    status       text,
    mail_id      bigint,
    recipient_id bigint
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_request "player"."support_requests";
    v_mail_id bigint;
begin
    select * into v_request from "player"."support_requests" as "r" where "r"."id" = p_request_id for update;
    if v_request."id" is null then
        return query select 'not_found', 0::bigint, 0::bigint;
        return;
    end if;
    if v_request."status" <> 'open' then
        return query select 'already', 0::bigint, 0::bigint;
        return;
    end if;
    insert into "player"."mails" ("sender_name", "recipient_id", "mail_type", "title", "content", "expires_at")
    select 'GM', "c"."id", 1, 'Trả lời hỗ trợ', p_answer, now() + make_interval(days => p_days)
    from "player"."characters" as "c" where "c"."id" = v_request."character_id"
    returning "id" into v_mail_id;
    update "player"."support_requests" as "r"
    set "status" = 'answered', "answer" = p_answer, "answered_by" = p_actor, "answered_at" = now()
    where "r"."id" = p_request_id;
    return query select 'answered', coalesce(v_mail_id, 0), v_request."character_id";
end;
$function$;

CREATE OR REPLACE FUNCTION player.create_support_request (
  p_character_id  bigint,
  p_kind          text,
  p_message       text,
  p_reported_name text,
  p_max_open      integer,
  p_max_daily     integer
)
  RETURNS TABLE (
    status     text,
    request_id bigint
  )
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    v_player "player"."characters";
    v_reported "player"."characters";
    v_id bigint;
begin
    select * into v_player from "player"."characters" as "c" where "c"."id" = p_character_id;
    if v_player."id" is null then
        return query select 'no_player', 0::bigint;
        return;
    end if;
    if p_kind = 'report' then
        select * into v_reported from "player"."characters" as "c" where lower("c"."name") = lower(p_reported_name) limit 1;
        if v_reported."id" is null or v_reported."account_id" = v_player."account_id" then
            return query select 'no_target', 0::bigint;
            return;
        end if;
    end if;
    perform pg_advisory_xact_lock(hashtextextended('support:' || v_player."account_id"::text, 0));
    if (select count(*) from "player"."support_requests" as "r"
        where "r"."account_id" = v_player."account_id" and "r"."status" = 'open') >= p_max_open
        or (select count(*) from "player"."support_requests" as "r"
        where "r"."account_id" = v_player."account_id" and "r"."created_at" > now() - interval '1 day') >= p_max_daily then
        return query select 'too_many', 0::bigint;
        return;
    end if;
    insert into "player"."support_requests" (
        "account_id", "character_id", "character_name", "kind", "message", "reported_character_id", "reported_name"
    )
    values (v_player."account_id", v_player."id", v_player."name", p_kind, p_message, v_reported."id", v_reported."name")
    returning "id" into v_id;
    return query select 'created', v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION player.set_chat_mute (
  p_account_id uuid,
  p_until      timestamp with time zone,
  p_reason     text,
  p_actor      text
)
  RETURNS void
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    insert into "player"."chat_mutes" ("account_id", "muted_until", "reason", "created_by")
    values (p_account_id, p_until, p_reason, p_actor)
    on conflict ("account_id") do update
    set "muted_until" = excluded."muted_until", "reason" = excluded."reason",
        "created_by" = excluded."created_by", "created_at" = now();
$function$;

ALTER TABLE "player"."chat_mutes"
  ADD CONSTRAINT "chat_mutes_account_id_fkey" FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE;

CREATE INDEX idx_support_requests_account ON player.support_requests USING btree (account_id, created_at);

CREATE INDEX idx_support_requests_status ON player.support_requests USING btree (status, id DESC);

GRANT EXECUTE ON FUNCTION "player"."answer_support_request"(bigint, text, text, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."answer_support_request"(bigint, text, text, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."answer_support_request"(bigint, text, text, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."create_support_request"(bigint, text, text, text, integer, integer) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."create_support_request"(bigint, text, text, text, integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."create_support_request"(bigint, text, text, text, integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."set_chat_mute"(uuid, timestamp WITH time zone, text, text) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."set_chat_mute"(uuid, timestamp WITH time zone, text, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."set_chat_mute"(uuid, timestamp WITH time zone, text, text) TO "postgres";

GRANT SELECT, USAGE ON SEQUENCE "player"."support_requests_id_seq" TO "game_server";

REVOKE ALL ON SEQUENCE "player"."support_requests_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "player"."support_requests_id_seq" TO "postgres";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."chat_mutes" TO "game_server";

GRANT SELECT ON TABLE "player"."chat_mutes" TO "service_role";

GRANT INSERT, SELECT, UPDATE ON TABLE "player"."support_requests" TO "game_server";

GRANT SELECT ON TABLE "player"."support_requests" TO "service_role";
