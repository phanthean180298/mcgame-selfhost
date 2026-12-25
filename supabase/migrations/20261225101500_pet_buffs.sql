set check_function_bodies = off;

create table "player"."pet_buffs" (
    "pet_id" bigint not null,
    "buff_id" integer not null,
    "expires_at" timestamp with time zone,
    "battles_left" integer,
    "created_at" timestamp with time zone not null default now(),
    constraint "pet_buffs_pkey" primary key ("pet_id", "buff_id"),
    constraint "pet_buffs_pet_id_fkey" foreign key ("pet_id") references "player"."character_pets" ("id") on delete cascade,
    constraint "pet_buffs_one_end_check" check (("expires_at" is null) <> ("battles_left" is null))
);

alter table "player"."pet_buffs" enable row level security;

grant select, insert, update, delete on table "player"."pet_buffs" to "game_server";

CREATE OR REPLACE FUNCTION player.list_pet_buffs(p_pet_id bigint, p_now timestamp with time zone)
 RETURNS TABLE(buff_id integer, expires_at timestamp with time zone, battles_left integer)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
    select b.buff_id, b.expires_at, b.battles_left
    from "player"."pet_buffs" as b
    where b.pet_id = p_pet_id and (b.expires_at > p_now or b.battles_left > 0)
    order by b.buff_id;
$function$;

CREATE OR REPLACE FUNCTION player.start_pet_buff(p_pet_id bigint, p_buff_id integer, p_now timestamp with time zone, p_seconds integer, p_battles integer)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
    insert into "player"."pet_buffs" as b (pet_id, buff_id, expires_at, battles_left)
    values (p_pet_id, p_buff_id, p_now + make_interval(secs => nullif(p_seconds, 0)), nullif(p_battles, 0))
    on conflict (pet_id, buff_id) do update
    set expires_at = greatest(b.expires_at, p_now) + make_interval(secs => nullif(p_seconds, 0)),
        battles_left = b.battles_left + excluded.battles_left;
$function$;

CREATE OR REPLACE FUNCTION player.spend_pet_battle(p_pet_id bigint)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
    delete from "player"."pet_buffs" where pet_id = p_pet_id and battles_left <= 1;
    update "player"."pet_buffs" set battles_left = battles_left - 1 where pet_id = p_pet_id and battles_left > 1;
$function$;

revoke all on function player.list_pet_buffs(bigint, timestamp with time zone) from public;
revoke all on function player.start_pet_buff(bigint, integer, timestamp with time zone, integer, integer) from public;
revoke all on function player.spend_pet_battle(bigint) from public;

grant execute on function player.list_pet_buffs(bigint, timestamp with time zone) to "game_server";
grant execute on function player.start_pet_buff(bigint, integer, timestamp with time zone, integer, integer) to "game_server";
grant execute on function player.spend_pet_battle(bigint) to "game_server";
