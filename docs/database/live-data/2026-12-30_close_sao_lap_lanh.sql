-- Closes the event "Sao Lấp Lánh" (activity 12) for now, as the owner asked on 30 Dec 2026. The page "activities" of the
-- dashboard opens it again. Running this file again only closes it once more.
update "data"."data_tbl_activity" set "enable" = false where "id" = 12;
