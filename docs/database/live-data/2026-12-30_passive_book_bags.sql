-- Three bags that give one skill book of pets at random, with their places in the shop of Đấu Pet (98) and of Hoang Thú Tranh
-- Hùng (136), for a database that already has its seeds. A new database gets the same rows from supabase/seeds. Run once,
-- after 2026-12-30_wild_arena_shop.sql and before the restart. Running it again changes nothing: prices and contents already
-- edited on the admin page stay as they are. Weight 60 against 100 gives the high books 30% together (the owner), by the draw
-- of internal/application/item/award_picker.go.
begin;
insert into "data"."data_tbl_item_template" ("id", "bind_type", "color", "color_code", "description", "gold", "honor", "i1", "i2", "i3", "icon_code", "info", "is_test", "item_level", "kind", "level", "makable", "n1", "n2", "n3", "name", "next_jewel_tid", "price", "prop_type", "propl_num", "req_class", "req_level", "res_code", "single_flag", "skill_id", "stack_max", "t", "tradable", "type", "use_type") values
    (1000031, 0, 3, 0, 'Mở ra nhận ngẫu nhiên 1 quyển: Ma Tâm, Man Lực, Trì Độn, Thuấn Ảnh hoặc Thần Thánh Phủ Định Trung Cấp', 0, 0, 0, 0, 0, 4030200160013, 'Nhấp đôi để mở túi quà', -1, 1, 5, 0, 0, 0, 0, 0, 'Túi Quà Kỹ Năng Trung Cấp (Ngẫu Nhiên)', 0, 0, 0, 0, '|1|2|3|4|6|5|', 1, 0, 0, 0, 99999, -1, 1, 550, 1),
    (1000032, 0, 2, 180, 'Mở ra nhận ngẫu nhiên 1 trong 11 quyển kỹ năng bị động trung cấp của pet', 0, 0, 0, 0, 0, 4030200160012, 'Nhấp đôi để mở túi quà', -1, 1, 5, 0, 0, 0, 0, 0, 'Túi Quà Kỹ Năng Bị Động Trung Cấp', 0, 0, 0, 0, '|1|2|3|4|6|5|', 1, 0, 0, 0, 99999, -1, 1, 550, 1),
    (1000033, 0, 3, 180, 'Mở ra nhận ngẫu nhiên 1 quyển kỹ năng bị động của pet, bậc trung cấp hoặc cao cấp', 0, 0, 0, 0, 0, 4030200160012, 'Nhấp đôi để mở túi quà', -1, 1, 5, 0, 0, 0, 0, 0, 'Túi Quà Kỹ Năng Bị Động Trung Cao Cấp', 0, 0, 0, 0, '|1|2|3|4|6|5|', 1, 0, 0, 0, 99999, -1, 1, 550, 1)
on conflict ("id") do nothing;
insert into "data"."bag_contents" ("item_id", "award_id", "type", "count", "rate", "payload")
select new.item_id, new.award_id, 29, 1, case when new.award_id between 2574 and 2584 then 60 else 100 end, '{}'::jsonb
from (values
    (1000031, 2876), (1000031, 2877), (1000031, 2878), (1000031, 2879), (1000031, 2701), (1000032, 1386), (1000032, 1387), (1000032, 1388),
    (1000032, 1389), (1000032, 1390), (1000032, 1391), (1000032, 1392), (1000032, 1393), (1000032, 1394), (1000032, 1395), (1000032, 1396),
    (1000033, 1386), (1000033, 1387), (1000033, 1388), (1000033, 1389), (1000033, 1390), (1000033, 1391), (1000033, 1392), (1000033, 1393),
    (1000033, 1394), (1000033, 1395), (1000033, 1396), (1000033, 2574), (1000033, 2575), (1000033, 2576), (1000033, 2577), (1000033, 2578),
    (1000033, 2579), (1000033, 2580), (1000033, 2581), (1000033, 2582), (1000033, 2583), (1000033, 2584)
) as new (item_id, award_id)
where not exists (select 1 from "data"."bag_contents" old where old.item_id = new.item_id);
insert into "data"."data_tbl_shop_slot" ("id", "amount", "gold", "gt", "item_id", "money", "p_num1", "p_num2", "p_type1", "p_type2", "point", "position", "price_all", "quality", "r", "sale", "sid", "st", "type") values
    (1000103, -1, 0, 0, 1000031, 0, 10000, 0, 19, 0, 0, 82, 0, 0, 1.000000, 0, 98, 0, 29),
    (1000104, -1, 0, 0, 1000031, 0, 10000, 0, 245, 0, 0, 5, 0, 0, 1.000000, 0, 136, 0, 29),
    (1000105, -1, 0, 0, 1000032, 0, 10000, 0, 245, 0, 0, 5, 0, 0, 1.000000, 0, 136, 0, 29),
    (1000106, -1, 0, 0, 1000033, 0, 15000, 0, 245, 0, 0, 5, 0, 0, 1.000000, 0, 136, 0, 29)
on conflict ("id") do nothing;
commit;
