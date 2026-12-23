-- Places the bots of the throwaway database: one in ten in the town, the others over 14 maps with
-- monsters, strong enough to win their fights. Stop the server first, it keeps players in memory.
with place as (
  select c.id, case when c.id % 10 = 0 then 1 else (array[2,3,4,5,8,14,15,17,26,27,33,34,40,41])[1 + c.id % 14] end as map
  from player.characters c
)
update player.characters c
set map_id = m.id, pos_x = m.safe_x, pos_y = m.safe_y
from place p join data.data_tbl_map m on m.id = p.map
where p.id = c.id;
update player.character_progression set level = 30;
update player.character_attributes
set strength = 200, agility = 100, stamina = 300, intelligence = 100, spirit = 100, current_hp = 100000, current_mp = 100000;
