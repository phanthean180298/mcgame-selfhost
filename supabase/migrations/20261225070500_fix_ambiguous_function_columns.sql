set check_function_bodies = off;

CREATE OR REPLACE FUNCTION player.upsert_character_farm_plot(p_character_id bigint, p_plot_npc_id integer, p_crop_npc_id integer, p_harvest_item_template_id integer, p_harvest_count integer, p_total_harvest_count integer, p_shared_harvester_ids bigint[], p_planted_at timestamp with time zone, p_ready_at timestamp with time zone)
 RETURNS TABLE(id bigint, created_at timestamp with time zone, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
    return query
    insert into player.character_farm_plots (
        character_id,
        plot_npc_id,
        crop_npc_id,
        harvest_item_template_id,
        harvest_count,
        total_harvest_count,
        shared_harvester_ids,
        planted_at,
        ready_at
    )
    values (
        p_character_id,
        p_plot_npc_id,
        p_crop_npc_id,
        p_harvest_item_template_id,
        p_harvest_count,
        p_total_harvest_count,
        p_shared_harvester_ids,
        p_planted_at,
        p_ready_at
    )
    on conflict (character_id, plot_npc_id)
    do update set
        crop_npc_id = excluded.crop_npc_id,
        harvest_item_template_id = excluded.harvest_item_template_id,
        harvest_count = excluded.harvest_count,
        total_harvest_count = excluded.total_harvest_count,
        shared_harvester_ids = excluded.shared_harvester_ids,
        planted_at = excluded.planted_at,
        ready_at = excluded.ready_at,
        updated_at = current_timestamp
    returning character_farm_plots.id, character_farm_plots.created_at, character_farm_plots.updated_at;
end;
$function$;

CREATE OR REPLACE FUNCTION player.upsert_guild_warehouse_material(p_guild_id bigint, p_template_id integer, p_count integer)
 RETURNS TABLE(id bigint, guild_id bigint, slot_index integer, template_id integer, stack_count integer)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
    v_id bigint;
    v_slot_index integer;
    v_stack integer;
BEGIN
    UPDATE player.guild_warehouse AS w
    SET stack_count = w.stack_count + p_count
    WHERE w.guild_id = p_guild_id AND w.template_id = p_template_id
    RETURNING w.id, w.slot_index, w.stack_count
    INTO v_id, v_slot_index, v_stack;

    IF FOUND THEN
        id := v_id;
        guild_id := p_guild_id;
        slot_index := v_slot_index;
        template_id := p_template_id;
        stack_count := v_stack;
        RETURN NEXT;
        RETURN;
    END IF;

    SELECT COALESCE(MIN(s), 0)
    FROM generate_series(0, COALESCE((SELECT MAX(w.slot_index) FROM player.guild_warehouse w WHERE w.guild_id = p_guild_id) + 1, 0)) AS s
    WHERE s NOT IN (SELECT w.slot_index FROM player.guild_warehouse w WHERE w.guild_id = p_guild_id)
    INTO v_slot_index;

    INSERT INTO player.guild_warehouse (guild_id, slot_index, template_id, stack_count)
    VALUES (p_guild_id, v_slot_index, p_template_id, p_count)
    RETURNING guild_warehouse.id, guild_warehouse.slot_index, guild_warehouse.stack_count
    INTO v_id, v_slot_index, v_stack;

    id := v_id;
    guild_id := p_guild_id;
    slot_index := v_slot_index;
    template_id := p_template_id;
    stack_count := v_stack;
    RETURN NEXT;
END;
$function$;
