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
