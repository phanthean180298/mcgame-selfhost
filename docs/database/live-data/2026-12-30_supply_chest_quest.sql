-- Quest 1863 "Thu Hồi Vật Tư": handing in one supply chest (1385) pays 100,000 silver, five times a day.
-- The data had no reward at all. Phan approved the number on 30 Dec 2026.
-- Run once, before the server restarts. A second run, or a row changed since, is left alone.
update "data"."data_tbl_quest" set "money_num" = 100000
where "id" = 1863 and "money_num" = 0 and "money_type" = 2;
