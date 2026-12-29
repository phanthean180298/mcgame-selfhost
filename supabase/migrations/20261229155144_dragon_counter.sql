-- Counter of Thần Long Viễn Cổ, Đinh Long and their evolved forms from 20 to 25, after the table of hidden pet stats in the
-- reference folder of the owner, approved on 29 December 2026.
update "data"."data_tbl_creature"
set "prop_counter" = 25
where "id" in (486, 487, 1414, 1415) and "prop_counter" = 20;
