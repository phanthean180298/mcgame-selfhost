SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION player.create_pet_arena_battle (
  p_attacker_id            bigint,
  p_defender_id            bigint,
  p_attacker_pet_id        bigint,
  p_defender_pet_id        bigint,
  p_attacker_rating_before integer,
  p_defender_rating_before integer,
  p_winner_id              bigint,
  p_rating_change          integer,
  p_battle_log             jsonb,
  p_season                 integer,
  p_created_at             timestamp with time zone
)
  RETURNS bigint
  LANGUAGE plpgsql
  SET search_path TO ''
  AS $function$
declare
    kept_films constant integer := 20;
    new_id bigint;
begin
    insert into player.pet_arena_battles (
        attacker_id,
        defender_id,
        attacker_pet_id,
        defender_pet_id,
        attacker_rating_before,
        defender_rating_before,
        winner_id,
        rating_change,
        battle_log,
        season,
        created_at
    )
    values (
        p_attacker_id,
        p_defender_id,
        p_attacker_pet_id,
        p_defender_pet_id,
        p_attacker_rating_before,
        p_defender_rating_before,
        p_winner_id,
        p_rating_change,
        p_battle_log,
        p_season,
        p_created_at
    )
    returning id into new_id;

    update player.pet_arena_battles
    set battle_log = '[]'::jsonb
    where id = (
        select battle.id
        from player.pet_arena_battles as battle
        where battle.attacker_id = p_attacker_id
        order by battle.created_at desc, battle.id desc
        offset kept_films
        limit 1
    );

    return new_id;
end;
$function$;
