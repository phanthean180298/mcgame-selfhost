SET local check_function_bodies = off;

CREATE TABLE "player"."currency_ledger" (
  "id"           bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "character_id" bigint                   NOT NULL,
  "currency"     text                     NOT NULL,
  "delta"        bigint                   NOT NULL,
  "balance"      bigint                   NOT NULL,
  "reason"       text,
  "created_at"   timestamp with time zone NOT NULL
) PARTITION BY RANGE (created_at);

ALTER TABLE "player"."currency_ledger"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "player"."item_ledger" (
  "id"                bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "item_id"           bigint                   NOT NULL,
  "template_id"       integer                  NOT NULL,
  "action"            text                     NOT NULL,
  "from_character_id" bigint,
  "to_character_id"   bigint,
  "old_count"         integer,
  "new_count"         integer,
  "snapshot"          jsonb,
  "reason"            text,
  "created_at"        timestamp with time zone NOT NULL
) PARTITION BY RANGE (created_at);

ALTER TABLE "player"."item_ledger"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "player"."currency_ledger"
  ALTER COLUMN "created_at" SET DEFAULT clock_timestamp();

ALTER TABLE "player"."item_ledger"
  ALTER COLUMN "created_at" SET DEFAULT clock_timestamp();

CREATE OR REPLACE FUNCTION player.check_currency_ledger()
  RETURNS TABLE (
    character_id   bigint,
    currency       text,
    balance        bigint,
    ledger_balance bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    with "last" as (
        select distinct on ("l"."character_id", "l"."currency") "l"."character_id", "l"."currency", "l"."balance"
        from "player"."currency_ledger" as "l"
        order by "l"."character_id", "l"."currency", "l"."id" desc
    ), "stored" as (
        select "w"."character_id", "v"."currency", "v"."amount"
        from "player"."character_wallet" as "w"
        cross join lateral (values ('money', "w"."money"), ('money_bind', "w"."money_bind"), ('gold', "w"."gold"),
            ('gold_bind', "w"."gold_bind"), ('honor', "w"."honor")) as "v"("currency", "amount")
        union all
        select "c"."character_id",
               concat('type:', "c"."currency_type", case when coalesce("c"."season", 0) <> 0 then concat(':', "c"."season") end),
               "c"."amount"
        from "player"."character_currencies" as "c"
    )
    select "s"."character_id", "s"."currency", "s"."amount", "last"."balance"
    from "stored" as "s"
    join "last" using ("character_id", "currency")
    where "s"."amount" <> "last"."balance";
$function$;

CREATE OR REPLACE FUNCTION player.currency_report (
  p_from timestamp with time zone,
  p_to   timestamp with time zone
)
  RETURNS TABLE (
    currency     text,
    reason       text,
    created      numeric,
    spent        numeric,
    players      bigint,
    largest_gain bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select "l"."currency", coalesce("l"."reason", '(unknown)'),
           coalesce(sum("l"."delta") filter (where "l"."delta" > 0), 0),
           coalesce(-sum("l"."delta") filter (where "l"."delta" < 0), 0),
           count(distinct "l"."character_id"), max("l"."delta")
    from "player"."currency_ledger" as "l"
    where "l"."created_at" >= p_from and "l"."created_at" < p_to
    group by 1, 2
    order by 3 desc;
$function$;

CREATE OR REPLACE FUNCTION player.prepare_ledger_partitions (
  p_months integer DEFAULT 3
)
  RETURNS integer
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
    v_table text;
    v_from timestamp with time zone;
    v_name text;
    v_created integer := 0;
begin
    perform pg_advisory_xact_lock(hashtext('player.prepare_ledger_partitions'));
    foreach v_table in array array['currency_ledger', 'item_ledger'] loop
        for i in 1..least(p_months, 24) loop
            v_from := (date_trunc('month', now() at time zone 'UTC') + make_interval(months => i)) at time zone 'UTC';
            v_name := v_table || to_char(v_from at time zone 'UTC', '"_"YYYY"_"MM');
            if to_regclass(format('"player".%I', v_name)) is null then
                execute format('create table "player".%I partition of "player".%I for values from (%L) to (%L)',
                    v_name, v_table, v_from,
                    ((v_from at time zone 'UTC') + interval '1 month') at time zone 'UTC');
                execute format('alter table "player".%I enable row level security', v_name);
                v_created := v_created + 1;
            end if;
        end loop;
    end loop;
    return v_created;
end;
$function$;

CREATE OR REPLACE FUNCTION player.record_currency_change()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
    v_old bigint := case when tg_op = 'UPDATE' then old."amount" else 0 end;
begin
    if new."amount" <> v_old then
        insert into "player"."currency_ledger" ("character_id", "currency", "delta", "balance", "reason")
        values (new."character_id",
                concat('type:', new."currency_type", case when coalesce(new."season", 0) <> 0 then concat(':', new."season") end),
                new."amount" - v_old, new."amount",
                nullif(current_setting('mcgame.reason', true), ''));
    end if;
    return null;
end;
$function$;

CREATE OR REPLACE FUNCTION player.record_item_change()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
    v_reason text := nullif(current_setting('mcgame.reason', true), '');
begin
    if tg_op = 'INSERT' then
        insert into "player"."item_ledger" ("item_id", "template_id", "action", "to_character_id", "new_count", "reason")
        values (new."id", new."template_id", 'create', new."character_id", new."stack_count", v_reason);
    elsif tg_op = 'DELETE' then
        insert into "player"."item_ledger" ("item_id", "template_id", "action", "from_character_id", "old_count", "snapshot", "reason")
        values (old."id", old."template_id", 'delete', old."character_id", old."stack_count", to_jsonb(old), v_reason);
    else
        insert into "player"."item_ledger" ("item_id", "template_id", "action", "from_character_id", "to_character_id", "old_count", "new_count", "reason")
        values (new."id", new."template_id",
                case when new."character_id" <> old."character_id" then 'transfer' else 'count' end,
                old."character_id", new."character_id", old."stack_count", new."stack_count", v_reason);
    end if;
    return null;
end;
$function$;

CREATE OR REPLACE FUNCTION player.record_wallet_change()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
    v_old jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
    v_new jsonb := to_jsonb(new);
begin
    insert into "player"."currency_ledger" ("character_id", "currency", "delta", "balance", "reason")
    select new."character_id", "k"."name",
           (v_new ->> "k"."name")::bigint - coalesce((v_old ->> "k"."name")::bigint, 0),
           (v_new ->> "k"."name")::bigint,
           nullif(current_setting('mcgame.reason', true), '')
    from unnest(array['money', 'money_bind', 'gold', 'gold_bind', 'honor']) as "k"("name")
    where (v_new ->> "k"."name")::bigint <> coalesce((v_old ->> "k"."name")::bigint, 0);
    return null;
end;
$function$;

ALTER TABLE "player"."currency_ledger"
  ADD CONSTRAINT "currency_ledger_pkey" PRIMARY KEY (id, created_at);

ALTER TABLE "player"."item_ledger"
  ADD CONSTRAINT "item_ledger_pkey" PRIMARY KEY (id, created_at);

CREATE INDEX idx_currency_ledger_character ON ONLY player.currency_ledger USING btree (character_id, created_at DESC);

CREATE INDEX idx_currency_ledger_time ON ONLY player.currency_ledger USING brin (created_at);

CREATE TABLE "player"."currency_ledger_default" PARTITION OF "player"."currency_ledger" DEFAULT;

ALTER TABLE "player"."currency_ledger_default"
  ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_item_ledger_from ON ONLY player.item_ledger USING btree (from_character_id, created_at DESC);

CREATE INDEX idx_item_ledger_item ON ONLY player.item_ledger USING btree (item_id, created_at DESC);

CREATE INDEX idx_item_ledger_to ON ONLY player.item_ledger USING btree (to_character_id, created_at DESC);

CREATE TABLE "player"."item_ledger_default" PARTITION OF "player"."item_ledger" DEFAULT;

ALTER TABLE "player"."item_ledger_default"
  ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_currency_ledger
  AFTER INSERT OR UPDATE OF amount ON player.character_currencies
  FOR EACH ROW
  EXECUTE FUNCTION player.record_currency_change();

CREATE TRIGGER trg_item_ledger_update
  AFTER UPDATE ON player.character_items
  FOR EACH ROW
  WHEN (((old.character_id IS DISTINCT FROM new.character_id) OR (old.stack_count IS DISTINCT FROM new.stack_count)))
  EXECUTE FUNCTION player.record_item_change();

CREATE TRIGGER trg_item_ledger
  AFTER INSERT OR DELETE ON player.character_items
  FOR EACH ROW
  EXECUTE FUNCTION player.record_item_change();

CREATE TRIGGER trg_wallet_ledger_insert
  AFTER INSERT ON player.character_wallet
  FOR EACH ROW
  EXECUTE FUNCTION player.record_wallet_change();

CREATE TRIGGER trg_wallet_ledger_update
  AFTER UPDATE ON player.character_wallet
  FOR EACH ROW
  WHEN ((old.* IS DISTINCT FROM new.*))
  EXECUTE FUNCTION player.record_wallet_change();

REVOKE ALL ON FUNCTION "player"."prepare_ledger_partitions"(integer) FROM PUBLIC;

REVOKE ALL ON FUNCTION "player"."record_currency_change"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "player"."record_item_change"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "player"."record_wallet_change"() FROM PUBLIC;
