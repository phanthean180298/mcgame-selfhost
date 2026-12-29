// Bosses that stand on the ground of a real map, whom everybody may fight (type 10, sub_type "all") and who have a
// troop, but whom activity.xml does not list: Kỵ Sĩ Cơ Giáp and the others beside the late flying bosses, Thiên Diện
// Ma Vương, the dragons and Phản Quân Đại Tướng. Without a row a click on them opened no fight. Maps from 500 on are
// dungeons that cannot be entered yet. The dragons and the general have no level of their own, so their troop gives it.
package main

import (
	"context"

	"github.com/jackc/pgx/v5"
)

const firstDungeonMap = 500

func readStandingRowsFromDB(ctx context.Context, conn *pgx.Conn, exclude map[int]struct{}) ([]scheduleBossRow, error) {
	rows, err := conn.Query(ctx, `
		select n.id, trim(coalesce(n.name, '')), n.pos_map_id::int,
		       case when n.lv::int > 0 then n.lv::int else max(c.level)::int end
		from data.data_tbl_npc n
		join data.data_tbl_map m on m.id = n.pos_map_id
		join data.data_tbl_npc_creature c on c.nid = n.id
		where n.type::int = 10
		  and n.sub_type = 'all'
		  and n.layer::int <> 3
		  and n.pos_map_id::int < $1
		group by n.id, n.name, n.pos_map_id, n.lv
		order by n.id
	`, firstDungeonMap)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []scheduleBossRow
	for rows.Next() {
		row := scheduleBossRow{Kind: "ground", Tier: "normal", ChannelScope: "all", Description: "Stands on the map with a troop, not listed in activity.xml"}
		if err := rows.Scan(&row.NID, &row.Name, &row.MapID, &row.Level); err != nil {
			return nil, err
		}
		if _, listed := exclude[row.NID]; !listed {
			out = append(out, row)
		}
	}
	return out, rows.Err()
}
