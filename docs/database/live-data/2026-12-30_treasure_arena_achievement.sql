-- Achievement 4016 (win once in Đấu Trường Đoạt Bảo) can be earned now that the event exists. Can run again without harm.
-- 4017 (a purple pet or orange gear from the arena) stays off: the arena gives neither yet.
update "data"."data_tbl_achievement" set "enable" = 1 where "id" = 4016 and "enable" = -1;
