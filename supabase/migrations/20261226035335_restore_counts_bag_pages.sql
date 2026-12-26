CREATE OR REPLACE FUNCTION player.restore_deleted_item (
  p_ledger_id    bigint,
  p_character_id bigint
)
  RETURNS bigint
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
    v_snapshot jsonb;
    v_item "player"."character_items";
    v_slot integer;
    v_pages integer;
    v_deleted_id bigint;
begin
    perform pg_advisory_xact_lock(hashtext('restore_item:' || p_character_id));
    select "snapshot", "item_id" into v_snapshot, v_deleted_id from "player"."item_ledger"
    where "id" = p_ledger_id and "action" = 'delete' and "from_character_id" = p_character_id;
    if v_snapshot is null then
        raise exception 'no deleted item in this record';
    end if;
    if exists (select 1 from "player"."item_ledger" where "reason" = 'restore:' || p_ledger_id)
       or exists (select 1 from "player"."item_ledger" where "item_id" = v_deleted_id and "id" > p_ledger_id and "action" = 'create') then
        raise exception 'this item was already restored';
    end if;
    select "bag_slots" into v_pages from "player"."characters_full" where "id" = p_character_id;
    select min("s") into v_slot from generate_series(0, greatest(coalesce(v_pages, 1), 1) * 30 - 1) as "s"
    where not exists (select 1 from "player"."character_items"
        where "character_id" = p_character_id and "slot_type" = 0 and "slot_index" = "s");
    if v_slot is null then
        raise exception 'the bag is full';
    end if;
    v_item := jsonb_populate_record(null::"player"."character_items", v_snapshot);
    v_item."id" := nextval(pg_get_serial_sequence('player.character_items', 'id'));
    v_item."slot_type" := 0;
    v_item."slot_index" := v_slot;
    perform set_config('mcgame.reason', 'restore:' || p_ledger_id, true);
    insert into "player"."character_items" select v_item.*;
    return v_item."id";
end;
$function$;

CREATE OR REPLACE FUNCTION player.restore_snapshot_item (
  p_snapshot_id  bigint,
  p_character_id bigint,
  p_item_id      bigint
)
  RETURNS bigint
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
    v_item jsonb;
    v_held bigint;
    v_data jsonb;
    v_souls jsonb;
    v_slot integer;
    v_pages integer;
begin
    perform 1 from "player"."characters" where "id" = "p_character_id" for update;
    select "data" into v_data from "player"."character_snapshots" where "id" = "p_snapshot_id" and "character_id" = "p_character_id";
    select "item", "held_back" into v_item, v_held from "player"."snapshot_items_to_return"("p_snapshot_id") where ("item" ->> 'id')::bigint = "p_item_id";
    if v_data is null or v_item is null then
        raise exception 'this item is not in the copy';
    end if;
    if v_held > 0 then
        raise exception 'this item was given to another player or to the guild';
    end if;
    if exists (select 1 from "player"."character_items" where "id" = "p_item_id") then
        raise exception 'the player still has this item';
    end if;
    if exists (select 1 from "player"."item_ledger" "d" join "player"."item_ledger" "r" on "r"."reason" = 'restore:' || "d"."id" and "r"."reason" like 'restore:%'
        where "d"."item_id" = "p_item_id" and "d"."action" = 'delete') then
        raise exception 'this item was already restored';
    end if;
    select "bag_slots" into v_pages from "player"."character_resources" where "character_id" = "p_character_id";
    select min("s") into v_slot from generate_series(0, greatest(coalesce(v_pages, 1), 1) * 30 - 1) as "s"
    where not exists (select 1 from "player"."character_items" where "character_id" = "p_character_id" and "slot_type" = 0 and "slot_index" = "s");
    if v_slot is null then
        raise exception 'the bag is full';
    end if;
    perform set_config('mcgame.reason', 'snapshot:' || "p_snapshot_id", true);
    perform "player"."put_snapshot_rows"('character_items', jsonb_build_array(v_item || jsonb_build_object('slot_type', 0, 'slot_index', v_slot)));
    select jsonb_agg("r"."value") into v_souls from jsonb_array_elements(v_data -> 'item_souls') "r" where ("r"."value" ->> 'item_id')::bigint = "p_item_id";
    perform "player"."put_snapshot_rows"('item_souls', v_souls);
    return "p_item_id";
end;
$function$;
