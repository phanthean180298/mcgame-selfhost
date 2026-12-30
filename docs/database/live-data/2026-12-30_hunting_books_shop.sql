-- The shop "Sách Bắt Lag" (shop 137, silver) and its seven longer books, for a database that already has its seeds. A new
-- database gets the same rows from supabase/seeds. Run once, before the restart with the build that brings the window.
-- Running it again changes nothing, and prices already edited on the admin page stay as they are.
begin;
insert into "data"."data_tbl_item_template" ("id", "bind_type", "color", "color_code", "description", "gold", "honor", "i1", "i2", "i3", "icon_code", "info", "is_test", "item_level", "kind", "level", "makable", "n1", "n2", "n3", "name", "next_jewel_tid", "price", "prop_type", "propl_num", "req_class", "req_level", "res_code", "single_flag", "skill_id", "stack_max", "t", "tradable", "type", "use_type") values
    (1000001, 0, 4, 0, 'Nhanh chóng gặp được kẻ địch, giúp tăng kinh nghiệm dễ dàng', 90, 0, 0, 0, 0, 4030200180014, 'Nhấp đôi để sử dụng. Trong vòng 12 giờ người chơi sẽ có thể gặp địch tại chỗ.', -1, 0, 5, 1, 0, 0, 0, 0, 'Sách Gặp Địch Tại Chỗ (12 Giờ)', 0, 0, 0, 0, '|1|2|3|4|6|5|', 1, 0, 0, 0, 99999, -1, 1, 500, 1),
    (1000002, 0, 2, 0, 'Giúp bạn gặp đầy quái trong mỗi trận đánh', 25, 0, 0, 0, 0, 4030200170100, 'Nhấp đôi sử dụng, trong 3 giờ sẽ gặp đầy quái', -1, 0, 5, 1, 0, 0, 0, 0, 'Sách Gặp Đầy Quái (3 Giờ)', 0, 0, 0, 0, '|1|2|3|4|6|5|', 1, 0, 0, 0, 99999, -1, 1, 500, 1),
    (1000003, 0, 3, 0, 'Giúp bạn gặp đầy quái trong mỗi trận đánh', 25, 0, 0, 0, 0, 4030200170100, 'Nhấp đôi sử dụng, trong 6 giờ sẽ gặp đầy quái', -1, 0, 5, 1, 0, 0, 0, 0, 'Sách Gặp Đầy Quái (6 Giờ)', 0, 0, 0, 0, '|1|2|3|4|6|5|', 1, 0, 0, 0, 99999, -1, 1, 500, 1),
    (1000004, 0, 4, 0, 'Giúp bạn gặp đầy quái trong mỗi trận đánh', 25, 0, 0, 0, 0, 4030200170100, 'Nhấp đôi sử dụng, trong 12 giờ sẽ gặp đầy quái', -1, 0, 5, 1, 0, 0, 0, 0, 'Sách Gặp Đầy Quái (12 Giờ)', 0, 0, 0, 0, '|1|2|3|4|6|5|', 1, 0, 0, 0, 99999, -1, 1, 500, 1),
    (1000005, 0, 2, 0, 'Nhấp đôi sử dụng, trong vòng 3 giờ sẽ gặp rất nhiều quái', 85, 0, 0, 0, 0, 4030200170084, 'Nhấp đôi sử dụng, trong vòng 3 giờ sẽ gặp rất nhiều quái', -1, 0, 5, 1, 0, 0, 0, 0, 'Sách Gặp Địch Điên Cuồng (3 Giờ)', 0, 0, 0, 0, '|1|2|3|4|6|5|', 1, 0, 0, 0, 99999, -1, 1, 500, 1),
    (1000006, 0, 3, 0, 'Nhấp đôi sử dụng, trong vòng 6 giờ sẽ gặp rất nhiều quái', 85, 0, 0, 0, 0, 4030200170084, 'Nhấp đôi sử dụng, trong vòng 6 giờ sẽ gặp rất nhiều quái', -1, 0, 5, 1, 0, 0, 0, 0, 'Sách Gặp Địch Điên Cuồng (6 Giờ)', 0, 0, 0, 0, '|1|2|3|4|6|5|', 1, 0, 0, 0, 99999, -1, 1, 500, 1),
    (1000007, 0, 4, 0, 'Nhấp đôi sử dụng, trong vòng 12 giờ sẽ gặp rất nhiều quái', 85, 0, 0, 0, 0, 4030200170084, 'Nhấp đôi sử dụng, trong vòng 12 giờ sẽ gặp rất nhiều quái', -1, 0, 5, 1, 0, 0, 0, 0, 'Sách Gặp Địch Điên Cuồng (12 Giờ)', 0, 0, 0, 0, '|1|2|3|4|6|5|', 1, 0, 0, 0, 99999, -1, 1, 500, 1)
on conflict ("id") do nothing;
insert into "data"."data_tbl_shop" ("id", "name", "type") values (137, 'Shop Sách Bắt Lag', 1)
on conflict ("id") do nothing;
insert into "data"."data_tbl_shop_slot" ("id", "amount", "gold", "gt", "item_id", "money", "p_num1", "p_num2", "p_type1", "p_type2", "point", "position", "price_all", "quality", "r", "sale", "sid", "st", "type") values
    (1000056, -1, 0, 0, 1857, 1350000, 0, 0, 0, 0, 0, 1, 0, 0, 1.000000, 0, 137, 0, 29),
    (1000057, -1, 0, 0, 1872, 3150000, 0, 0, 0, 0, 0, 2, 0, 0, 1.000000, 0, 137, 0, 29),
    (1000058, -1, 0, 0, 1873, 6300000, 0, 0, 0, 0, 0, 3, 0, 0, 1.000000, 0, 137, 0, 29),
    (1000059, -1, 0, 0, 1000001, 12600000, 0, 0, 0, 0, 0, 4, 0, 0, 1.000000, 0, 137, 0, 29),
    (1000060, -1, 0, 0, 2056, 1350000, 0, 0, 0, 0, 0, 5, 0, 0, 1.000000, 0, 137, 0, 29),
    (1000061, -1, 0, 0, 1000002, 3150000, 0, 0, 0, 0, 0, 6, 0, 0, 1.000000, 0, 137, 0, 29),
    (1000062, -1, 0, 0, 1000003, 6300000, 0, 0, 0, 0, 0, 7, 0, 0, 1.000000, 0, 137, 0, 29),
    (1000063, -1, 0, 0, 1000004, 12600000, 0, 0, 0, 0, 0, 8, 0, 0, 1.000000, 0, 137, 0, 29),
    (1000064, -1, 0, 0, 329, 1875000, 0, 0, 0, 0, 0, 9, 0, 0, 1.000000, 0, 137, 0, 29),
    (1000065, -1, 0, 0, 1000005, 4375000, 0, 0, 0, 0, 0, 10, 0, 0, 1.000000, 0, 137, 0, 29),
    (1000066, -1, 0, 0, 1000006, 8750000, 0, 0, 0, 0, 0, 11, 0, 0, 1.000000, 0, 137, 0, 29),
    (1000067, -1, 0, 0, 1000007, 17500000, 0, 0, 0, 0, 0, 12, 0, 0, 1.000000, 0, 137, 0, 29)
on conflict ("id") do nothing;
commit;
