-- Counter of the other divine dragons raised to 25, the value of Thần Long Viễn Cổ and Đinh Long: Ác Long Sơ Sinh from 0,
-- Linh Long and Tiểu Linh Long from 15, Long Tiểu Thanh and its evolved form from 20. Asked for by the owner on
-- 30 December 2026. This is a choice of the owner, not a number of the original.
update "data"."data_tbl_creature"
set "prop_counter" = 25
where "id" in (9, 902, 921, 2277, 2278) and "prop_counter" < 25;
