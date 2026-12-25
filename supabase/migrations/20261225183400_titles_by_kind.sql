-- The client sorts titles by their kind (k = 2: with an end), not by whether they are drawn as a picture (s).
CREATE OR REPLACE FUNCTION player.get_active_special_title(p_character_id bigint)
 RETURNS TABLE(title_id integer)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
    select ct.title_id
    from player.character_titles as ct
    inner join data.data_tbl_title as dt on ct.title_id = dt.id
    where ct.character_id = p_character_id
      and ct.is_active = true
      and (ct.expires_at is null or ct.expires_at > now())
      and dt.k = 2
    limit 1;
$function$
;
CREATE OR REPLACE FUNCTION player.get_character_special_titles(p_character_id bigint)
 RETURNS SETOF integer
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
    select ct.title_id
    from player.character_titles as ct
    inner join data.data_tbl_title as dt on ct.title_id = dt.id
    where ct.character_id = p_character_id
      and (ct.expires_at is null or ct.expires_at > now())
      and dt.k = 2
    order by ct.obtained_at desc;
$function$
;
CREATE OR REPLACE FUNCTION player.set_active_title(p_character_id bigint, p_title_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
    activated_rows integer := 0;
begin
    update player.character_titles as ct
    set is_active = false
    where ct.character_id = p_character_id
      and not exists (
          select 1
          from data.data_tbl_title as dt
          where dt.id = ct.title_id
            and dt.k = 2
      );

    if p_title_id > 0 then
        update player.character_titles
        set is_active = true
        where character_id = p_character_id
          and title_id = p_title_id;

        get diagnostics activated_rows = row_count;
        return activated_rows > 0;
    end if;

    return true;
end;
$function$
;
CREATE OR REPLACE FUNCTION player.set_active_special_title(p_character_id bigint, p_title_id integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
    activated_rows integer := 0;
begin
    update player.character_titles as ct
    set is_active = false
    where ct.character_id = p_character_id
      and exists (
          select 1
          from data.data_tbl_title as dt
          where dt.id = ct.title_id
            and dt.k = 2
      );

    if p_title_id > 0 then
        update player.character_titles as ct
        set is_active = true
        where ct.character_id = p_character_id
          and ct.title_id = p_title_id
          and exists (
              select 1
              from data.data_tbl_title as dt
              where dt.id = ct.title_id
                and dt.k = 2
          );

        get diagnostics activated_rows = row_count;
        return activated_rows > 0;
    end if;

    return true;
end;
$function$
;
CREATE OR REPLACE FUNCTION player.get_active_title(p_character_id bigint)
 RETURNS TABLE(title_id integer)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
    select ct.title_id
    from player.character_titles as ct
    inner join data.data_tbl_title as dt on ct.title_id = dt.id
    where ct.character_id = p_character_id
      and ct.is_active = true
      and (ct.expires_at is null or ct.expires_at > now())
      and dt.k <> 2
    limit 1;
$function$
;
CREATE OR REPLACE FUNCTION player.get_character_titles(p_character_id bigint)
 RETURNS SETOF integer
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
    select ct.title_id
    from player.character_titles as ct
    inner join data.data_tbl_title as dt on ct.title_id = dt.id
    where ct.character_id = p_character_id
      and (ct.expires_at is null or ct.expires_at > now())
      and dt.k <> 2
    order by ct.obtained_at desc;
$function$;
