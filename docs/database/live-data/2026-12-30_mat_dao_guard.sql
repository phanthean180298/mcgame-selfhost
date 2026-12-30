-- The guard of Mật Đạo (NPC 61) stands on his map around the event `secret_passage`: from 30 minutes before it until it ends.
-- Run once, after supabase/seeds/event_schedule.sql (it adds the event) and before the new server starts.
-- Only the row as it was shipped is changed. The new note keeps a second run away from a row the owner switched off later.
update "public"."npc_schedule"
set "mode" = 'event', "event_code" = 'secret_passage', "lead_minutes" = 30, "stay_minutes" = 0,
    "note" = 'Theo sự kiện Mật Đạo Phản Kích Chiến'
where "npc_id" = 61 and "mode" = 'off' and "event_code" is null and "note" = 'Bản gốc theo sự kiện Mật Đạo';
