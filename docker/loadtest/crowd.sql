-- Places every bot of the throwaway database in the town, spread around the arrival point, as on
-- the day of an event. Stop the server first, it keeps players in memory.
update player.characters c
set map_id = m.id,
    pos_x = greatest(60, m.safe_x + (c.id * 37 % 1200)::int - 600),
    pos_y = greatest(60, m.safe_y + (c.id * 91 % 800)::int - 400)
from data.data_tbl_map m where m.id = 1;
update player.character_progression set level = 30;
