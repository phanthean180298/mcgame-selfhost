-- Draft for prompt 3. Not applied yet: apply to the compose database, smoke-test, then capture
-- with `supabase db diff --db-url "$DB_URL" -f admin_users`.
--
-- Dashboard admins and their roles. Only the service role reads this table (the dashboard server).
-- public.is_admin() used to trust the fixed address admin@gmail.com; it now needs an operator or
-- owner row and a two-step session, because the browser can reach PostgREST with the user's token.

create table if not exists "public"."admin_users" (
    "user_id" uuid primary key references "auth"."users" ("id") on delete cascade,
    "role" text not null check ("role" in ('viewer', 'support', 'operator', 'owner')),
    "created_at" timestamptz not null default now()
);

alter table "public"."admin_users" enable row level security;
revoke all on table "public"."admin_users" from "anon", "authenticated";
grant select, insert, update, delete on table "public"."admin_users" to "service_role";

create or replace function "public"."is_admin"()
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
    select coalesce("auth"."jwt"() ->> 'aal', '') = 'aal2'
       and exists (
           select 1
           from "public"."admin_users"
           where "user_id" = "auth"."uid"()
             and "role" in ('operator', 'owner')
       );
$function$;

-- First owner: create the user in Studio (Authentication > Add user), then run once:
--   insert into "public"."admin_users" ("user_id", "role")
--   select "id", 'owner' from "auth"."users" where "email" = '<owner email>';
