-- Food that raises stats (shop 138) at the ordinary price of the restaurant of Đông Huyền Thành, as Phan asked: combo,
-- counter, crit, hit and speed lose the ten times. Run after 2026-12-30_buff_foods_shop.sql. A price that is no longer the
-- old one, such as one edited on the admin page, stays as it is, so running it again changes nothing.
update "data"."data_tbl_shop_slot" as slot set "money" = new.price
from (values
    (1000071, 480000, 48000),
    (1000072, 1440000, 144000),
    (1000073, 2880000, 288000),
    (1000074, 5760000, 576000),
    (1000075, 480000, 48000),
    (1000076, 1440000, 144000),
    (1000077, 2880000, 288000),
    (1000078, 5760000, 576000),
    (1000079, 480000, 48000),
    (1000080, 1440000, 144000),
    (1000081, 2880000, 288000),
    (1000082, 5760000, 576000),
    (1000083, 480000, 48000),
    (1000084, 1440000, 144000),
    (1000085, 2880000, 288000),
    (1000086, 5760000, 576000),
    (1000087, 288000, 28800),
    (1000088, 864000, 86400),
    (1000089, 1728000, 172800),
    (1000090, 3456000, 345600)
) as new(id, old, price)
where slot."id" = new.id and slot."sid" = 138 and slot."money" = new.old;
