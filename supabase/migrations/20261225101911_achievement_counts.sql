SET local check_function_bodies = off;

CREATE TABLE "player"."achievement_counts" (
  "character_id" bigint NOT NULL,
  "kind"         text   NOT NULL,
  "subject"      bigint NOT NULL DEFAULT 0,
  "n"            bigint NOT NULL DEFAULT 0,
  CONSTRAINT "achievement_counts_pkey" PRIMARY KEY (character_id, kind, subject)
);

ALTER TABLE "player"."achievement_counts"
  ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION player.achievement_facts (
  p_character_id bigint
)
  RETURNS TABLE (
    fact text,
    val  bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
with
stat as materialized (
    select s."feature_key" as k, s."state" as j from "player"."character_stat_features" s where s."character_id" = "p_character_id"),
act as materialized (
    select a."activity" as k, a."state" as j from "player"."character_activity_states" a where a."character_id" = "p_character_id"),
pets as materialized (
    select p."template_id" as tpl, p."level" as lvl, c."class_id" as cls, c."q_level" as q, p."grow_rate" as grow,
        case when p."grow_rate" <= 1.1 then 1 when p."grow_rate" <= 1.3 then 2 when p."grow_rate" <= 1.6 then 3
             when p."grow_rate" <= 2.0 then 4 else 5 end as color,
        (select count(*) from generate_series(1, 15) g(i)
         where p."property"->>('skill' || g.i) ~ '^[1-9][0-9]*$') as skills
    from "player"."character_pets" p join "data"."data_tbl_creature" c on c."id" = p."template_id"
    where p."character_id" = "p_character_id"),
gear as materialized (
    select i."slot_type" as place, i."slot_index" as slot, i."template_id" as tpl, i."color_code" as color,
        greatest(i."star_level", i."enchant_level", case when i."properties"->>'upgradeNum' ~ '^[0-9]+$' then (i."properties"->>'upgradeNum')::int else 0 end) as up,
        coalesce(i."properties"->>'maker', '') <> '' as signed,
        coalesce(substring(i."properties"->>'flag' from '"sublimeId": *([0-9]+)')::int, 0) as sub,
        coalesce(substring(i."properties"->>'flag' from '"sublimeElement": *([0-9]+)')::int, 0) as elem
    from "player"."character_items" i
    where i."character_id" = "p_character_id" and i."item_type" = 2 and i."slot_type" in (1, 6)),
skills as materialized (
    select t."id", t."kind", t."type", greatest(s."level", t."level") as lvl
    from "player"."character_skills" s join "data"."data_tbl_skill" t on t."id" = s."skill_id"
    where s."character_id" = "p_character_id"),
wed as materialized (
    select m.* from "player"."marriages" m where "p_character_id" in (m."partner1_id", m."partner2_id")),
fairies as materialized (
    select f.value as j from stat, jsonb_each(case when jsonb_typeof(stat.j->'fairy') = 'object' then stat.j->'fairy' else '{}'::jsonb end) f where stat.k = 'fairy'),
days as materialized (
    select d."vitality_points" as pts from "player"."character_daily_act" d where d."character_id" = "p_character_id"),
rows as (
    select 'level' as fact, p."level"::bigint as val from "player"."character_progression" p where p."character_id" = "p_character_id"
    union all select 'rebirth', p."rebirth_level" from "player"."character_progression" p where p."character_id" = "p_character_id"
    union all select 'awaken', p."awaken_level" from "player"."character_progression" p where p."character_id" = "p_character_id"
    union all select x.k, x.v from "player"."character_wallet" w cross join lateral (values
        ('money_bind', w."money_bind"), ('gold_bind', w."gold_bind"), ('honor', w."honor"), ('fame', w."chivalry"),
        ('pop', w."pop"), ('unpop', -w."pop")) x(k, v) where w."character_id" = "p_character_id"
    union all select 'poor', 1 from "player"."character_wallet" w join "player"."character_progression" p using ("character_id")
        where w."character_id" = "p_character_id" and p."level" > 60 and w."money" + w."money_bind" + w."gold" + w."gold_bind" = 0
    union all select x.k, x.v from "player"."character_resources" r cross join lateral (values
        ('bags', r."bag_slots"), ('banks', r."bank_slots"), ('pet_places', r."pet_slots")) x(k, v) where r."character_id" = "p_character_id"
    union all select 'login_days', count(*) from days
    union all select 'vitality', max(pts) from days
    union all select 'signins', sum(length(replace((s."claimed_days_bitmap")::bit(64)::text, '0', ''))) from "player"."character_daily_signins" s where s."character_id" = "p_character_id"
    union all select 'quests', count(*) from "player"."quest_history" q where q."character_id" = "p_character_id"
    union all select distinct 'quest:' || q."quest_id", 1 from "player"."quest_history" q where q."character_id" = "p_character_id"
        and q."quest_id" in (5243, 1463, 3821, 5188, 3992, 5452, 2579, 170, 1134, 1256, 1299, 1366, 3380, 4649, 686, 687, 688, 689, 690, 691, 677, 2471, 4045, 5414)
    union all select 'pet_kinds', count(distinct tpl) from pets
    union all select 'pet_kinds:' || cls, count(distinct tpl) from pets group by cls
    union all select 'pet_colors', count(distinct color) from pets
    union all select 'pet_color_classes', count(*) from (select cls from pets where cls between 1 and 6 group by cls having count(distinct color) = 5) a
    union all select 'pet_color', max(color) from pets
    union all select 'god_color', max(color) from pets where q = 3
    union all select 'god_color:' || cls, max(color) from pets where q = 3 group by cls
    union all select 'god_level', max(lvl) from pets where q = 3
    union all select 'pet:' || tpl, max(color) from pets group by tpl
    union all select 'pet_best_purple', 1 from pets where grow = 2.0
    union all select 'pet_skills', max(skills) from pets where lvl >= 80
    union all select 'worn:' || tpl, max(color) from gear where place = 1 and slot in (13, 20, 21) group by tpl
    union all select 'fashion', count(*) from gear where place = 1 and slot = 20
    union all select 'flyer', count(*) from gear where place = 1 and slot = 13
    union all select 'wing', max(greatest(color, 1)) from gear where place = 1 and slot = 21
    union all select 'weapon', count(*) from gear where place = 1 and slot = 14
    union all select 'weapon_up', max(up) from gear where place = 1 and slot = 14
    union all select 'sub_weapons', count(*) from gear where place = 1 and slot between 15 and 19
    union all select 'gear:' || c.i, count(*) from gear, generate_series(2, 5) c(i) where place = 1 and slot between 0 and 11 and color >= c.i group by c.i
    union all select 'gear_signed', count(*) from gear where place = 1 and slot between 0 and 11 and color = 5 and signed
    union all select 'pet_gear:' || c.i, count(*) from gear, generate_series(1, 5) c(i) where place = 6 and greatest(color, 1) = c.i group by c.i
    union all select 'gear_sub:' || s.i, count(*) from gear, (values (25), (50)) s(i) where place = 1 and slot between 0 and 11 and sub >= s.i group by s.i
    union all select 'pet_gear_sub:' || s.i, count(*) from gear, (values (25), (50)) s(i) where place = 6 and sub >= s.i group by s.i
    union all select 'gear_elem:' || elem, count(*) from gear where place = 1 and slot between 0 and 11 and sub > 0 and elem > 0 group by elem
    union all select 'pet_gear_elem:' || elem, count(*) from gear where place = 6 and sub > 0 and elem > 0 group by elem
    union all select 'couple_wing', max(least(mine."color_code", other."color_code")) from wed
        join "player"."character_items" mine on mine."character_id" = "p_character_id" and mine."item_type" = 2 and mine."slot_type" = 1 and mine."slot_index" = 21
        join "player"."character_items" other on other."character_id" = case when wed."partner1_id" = "p_character_id" then wed."partner2_id" else wed."partner1_id" end
            and other."item_type" = 2 and other."slot_type" = 1 and other."slot_index" = 21 and other."template_id" = mine."template_id"
        where wed."divorced_at" is null
    union all select 'skill:' || v.i, count(*) from skills, (values (2), (5), (9)) v(i) where kind = 1 and lvl >= v.i group by v.i
    union all select 'life:' || type, max(lvl) from skills where kind = 2 and type between 14 and 18 group by type
    union all select 'life_best', max(lvl) from skills where kind = 2 and type between 14 and 18
    union all select 'dishes_known', count(*) from skills where kind = 2 and type = 21
    union all select 'known:' || id, 1 from skills where id in (5048, 5050, 5054, 5056, 5059, 5220)
    union all select 'train_body', max(id - 4070) from skills where id between 4071 and 4080
    union all select 'train_magic', max(id - 4100) from skills where id between 4101 and 4110
    union all select 'train_life', max(case when id = 3857 then 1 else id - 3871 end) from skills where id = 3857 or id between 3873 and 3881
    union all select 'train_speed', max(id - 4130) from skills where id between 4131 and 4140
    union all select 'titles', count(distinct t."title_id") from "player"."character_titles" t where t."character_id" = "p_character_id"
    union all select distinct 'title:' || t."title_id", 1 from "player"."character_titles" t where t."character_id" = "p_character_id"
        and t."title_id" in (19, 20, 21, 48, 22, 23, 24, 25, 26, 27, 28, 29, 30, 143, 144, 325, 326, 327)
    union all select 'friends', count(*) from "player"."friends" f where f."character_id" = "p_character_id"
    union all select 'guild', 1 from "player"."guild_members" g where g."character_id" = "p_character_id"
    union all select 'guild_points', max(g."contribution_total") from "player"."guild_members" g where g."character_id" = "p_character_id"
    union all select 'weddings', count(*) from wed
    union all select 'married_days', max(extract(day from now() - "married_at")::int) from wed where "divorced_at" is null
    union all select 'pet_arena_wins', sum(r."wins") from "player"."pet_arena_rankings" r where r."character_id" = "p_character_id"
    union all select 'estate_exp', e."exp" from "player"."character_magic_estates" e where e."character_id" = "p_character_id"
    union all select 'estate_land', e."farm_num" from "player"."character_magic_estates" e where e."character_id" = "p_character_id"
    union all select 'tower', greatest((j->>'top')::int, (j->>'climbed')::int) from act where k = 'phantom_tower'
    union all select 'corridor', (j->>'Climbed')::int from act where k = 'endless_corridor'
    union all select 'students', (select count(*) from jsonb_object_keys(j->'students')) from act where k = 'mentor' and jsonb_typeof(j->'students') = 'object'
    union all select 'trial:' || e.key, (e.value #>> '{}')::int from act, jsonb_each(j->'score') e where k = 'trials' and jsonb_typeof(j->'score') = 'object'
    union all select 'palace:' || l.key || ':' || p.key, 1 from stat, jsonb_each(j->'scores') l, jsonb_each(l.value) p
        where k = 'star_instance' and jsonb_typeof(j->'scores') = 'object' and (p.value #>> '{}')::numeric > 0
    union all select 'contract:' || e.key, floor((e.value #>> '{}')::numeric)::bigint from stat, jsonb_each(j) e where k = 'contract_pet' and jsonb_typeof(e.value) = 'number'
    union all select 'evolved:' || h."class_id", count(*) from stat, jsonb_each(j) e join "data"."data_tbl_creature_handbook" h on h."id"::text = e.key
        where k = 'active_pet' and e.value->>'actived' = 'true' group by h."class_id"
    union all select 'figure:' || e.key, 1 from stat, jsonb_each(j->'actArr') e where k = 'prs' and jsonb_typeof(j->'actArr') = 'object'
    union all select 'heiyaoshi', (j->>'lastActFigure')::int - 1 from stat where k = 'heiyaoshi'
    union all select 'shape:' || m.x[1], 1 from stat, jsonb_each(case when jsonb_typeof(j->'positions') = 'object' then j->'positions' else '{}'::jsonb end) p,
        regexp_matches(substring(p.value->>'activeFlag' from 's:\{([^}]*)\}'), '([0-9]+):1', 'g') m(x) where k = 'deco_hole'
    union all select 'book:' || b.key, (select count(*) from jsonb_object_keys(b.value)) from stat, jsonb_each(j->'mysBook') b
        where k = 'mystery_treasure' and jsonb_typeof(j->'mysBook') = 'object' and jsonb_typeof(b.value) = 'object'
    union all select 'fairy:' || (j->>'tid'), max(1 + case when (j->>'state') = '1' then 1 else 0 end) from fairies group by j->>'tid'
    union all select 'fairy_exp', max((j->>'exp')::bigint) from fairies
    union all select 'fairy_color', max((j->>'cc')::int) from fairies
    union all select 'fairy_skills', max((select count(*) from jsonb_each_text(case when jsonb_typeof(j->'skillFlag') = 'object' then j->'skillFlag' else '{}'::jsonb end) s where s.value ~ '^[1-9]')) from fairies
    union all select 'fairy_looks', count(*) from stat, regexp_split_to_table(j->>'actFairyList', '\|') x where k = 'fairy_skin' and x ~ '^[1-9]'
    union all select 'dress:' || b.key, 1 from "player"."characters" c, jsonb_each(coalesce(nullif(c."dress_info"::text, '')::jsonb->'book', '{}'::jsonb)) b
        where c."id" = "p_character_id" and b.key in ('1002','1007','1008','1009','1010','1011','1017','1018','1019','1020','1021','1022','1023','2009','2010','2011','2012','2013','2014')
    union all select case when b.key::int < 2000 then 'dresses' else 'flyers' end, count(*) from "player"."characters" c,
        jsonb_each(coalesce(nullif(c."dress_info"::text, '')::jsonb->'book', '{}'::jsonb)) b
        where c."id" = "p_character_id" and b.key ~ '^[0-9]+$' group by 1
)
select r.fact, r.val from rows r where r.val is not null and r.val <> 0;
$function$;

CREATE OR REPLACE FUNCTION player.add_achievement_counts (
  p_character_id bigint,
  p_counts       jsonb,
  p_oldest_day   bigint
)
  RETURNS void
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    delete from "player"."achievement_counts" d
    where d."character_id" = "p_character_id" and d."kind" like 'day.%' and d."subject" < "p_oldest_day";
    insert into "player"."achievement_counts" as c ("character_id", "kind", "subject", "n")
    select "p_character_id", r."kind", r."subject", r."n"
    from jsonb_to_recordset("p_counts") as r("kind" text, "subject" bigint, "n" bigint)
    on conflict ("character_id", "kind", "subject") do update set "n" =
        case when excluded."kind" = 'req' then c."n"
             when excluded."kind" like 'best.%' then greatest(c."n", excluded."n")
             else c."n" + excluded."n" end;
$function$;

CREATE OR REPLACE FUNCTION player.claim_character_achievement (
  p_character_id   bigint,
  p_achievement_id integer,
  p_claimed        boolean
)
  RETURNS boolean
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    with upd as (
        update "player"."character_achievements" a
        set "is_claimed" = "p_claimed", "claimed_at" = case when "p_claimed" then now() end
        where a."character_id" = "p_character_id" and a."achievement_id" = "p_achievement_id"
          and a."is_completed" and a."is_claimed" is distinct from "p_claimed"
        returning 1)
    select exists (select 1 from upd);
$function$;

CREATE OR REPLACE FUNCTION player.finish_character_achievements (
  p_character_id    bigint,
  p_achievement_ids integer[],
  p_at              timestamp with time zone
)
  RETURNS SETOF integer
  LANGUAGE sql
  SET search_path TO ''
  AS $function$
    insert into "player"."character_achievements" as a
        ("character_id", "achievement_id", "progress", "target", "is_completed", "is_claimed", "completed_at")
    select "p_character_id", t."id", 1, 1, true, false, "p_at" from unnest("p_achievement_ids") as t("id")
    on conflict ("character_id", "achievement_id") do update
        set "is_completed" = true, "completed_at" = excluded."completed_at"
        where a."is_completed" is not true
    returning a."achievement_id";
$function$;

CREATE OR REPLACE FUNCTION player.list_achievement_counts (
  p_character_id bigint
)
  RETURNS TABLE (
    kind    text,
    subject bigint,
    n       bigint
  )
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
    select c."kind", c."subject", c."n" from "player"."achievement_counts" c where c."character_id" = "p_character_id";
$function$;

ALTER TABLE "player"."achievement_counts"
  ADD CONSTRAINT "achievement_counts_character_id_fkey" FOREIGN KEY (character_id) REFERENCES player.characters(id) ON DELETE CASCADE;

GRANT EXECUTE ON FUNCTION "player"."achievement_facts"(bigint) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."achievement_facts"(bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."achievement_facts"(bigint) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."add_achievement_counts"(bigint, jsonb, bigint) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."add_achievement_counts"(bigint, jsonb, bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."add_achievement_counts"(bigint, jsonb, bigint) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."claim_character_achievement"(bigint, integer, boolean) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."claim_character_achievement"(bigint, integer, boolean) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."claim_character_achievement"(bigint, integer, boolean) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."finish_character_achievements"(bigint, integer[], timestamp WITH time zone) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."finish_character_achievements"(bigint, integer[], timestamp WITH time zone) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."finish_character_achievements"(bigint, integer[], timestamp WITH time zone) TO "postgres";

GRANT EXECUTE ON FUNCTION "player"."list_achievement_counts"(bigint) TO PUBLIC, "game_server";

REVOKE ALL ON FUNCTION "player"."list_achievement_counts"(bigint) FROM "postgres";

GRANT EXECUTE ON FUNCTION "player"."list_achievement_counts"(bigint) TO "postgres";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."achievement_counts" TO "game_server";
