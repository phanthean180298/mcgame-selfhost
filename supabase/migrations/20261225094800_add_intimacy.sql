set check_function_bodies = off;

CREATE OR REPLACE FUNCTION player.add_intimacy(p_from_id bigint, p_to_id bigint, p_amount integer)
 RETURNS integer
 LANGUAGE sql
 SET search_path TO ''
AS $function$
    with own as (
        update "player"."friends"
        set intimacy = coalesce(intimacy, 0) + p_amount
        where character_id = p_from_id and friend_id = p_to_id and type not in (1, 2)
        returning intimacy
    ), other as (
        update "player"."friends"
        set intimacy = coalesce(intimacy, 0) + p_amount
        where character_id = p_to_id and friend_id = p_from_id and type not in (1, 2)
          and exists (select 1 from own)
    ), couple as (
        update "player"."marriages"
        set intimacy = coalesce(intimacy, 0) + p_amount
        where divorced_at is null
          and ((partner1_id = p_from_id and partner2_id = p_to_id) or (partner1_id = p_to_id and partner2_id = p_from_id))
          and exists (select 1 from own)
    )
    select intimacy from own;
$function$;

revoke all on function player.add_intimacy(bigint, bigint, integer) from public;

grant execute on function player.add_intimacy(bigint, bigint, integer) to game_server;
