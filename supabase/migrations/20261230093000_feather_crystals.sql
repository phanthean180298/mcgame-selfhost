-- Crystals of the Mystery Furnace for the two wing feathers: Lông Vũ Thăng Tinh (8 gold) from 50 to 20 and Lông Vũ Kim Cương
-- (2 gold) from 50 to 5. One crystal then costs 0.4 gold, as with Mảnh Ghép Cánh of the same shop and the soul stones.
-- Asked for by the owner on 30 December 2026. This is a choice of the owner, not a number of the original.
update "data"."data_tbl_recycling"
set "value" = case "item_id" when 2906 then 20 else 5 end
where "type" = 1 and "item_id" in (2906, 2907);
