// When the people of the events stand on their maps, as the admin page saved it.
package store

import (
	"context"
	"time"

	"mcgame-server/internal/domain/npcplan"
)

func (s *Store) refreshNPCs(ctx context.Context) error {
	rows, err := s.pool.Query(ctx, `select npc_id, mode, coalesce(event_code, ''), lead_minutes, stay_minutes, open_minute, length_minutes,
		from_date, until_date, is_random, slots, spots from public.list_npc_schedule()`)
	if err != nil {
		return err
	}
	defer rows.Close()
	plans := map[int]npcplan.Plan{}
	for rows.Next() {
		var (
			id                       int32
			mode                     string
			lead, stay, open, length int16
			from, until              *time.Time
			plan                     npcplan.Plan
		)
		if err := rows.Scan(&id, &mode, &plan.Event, &lead, &stay, &open, &length, &from, &until, &plan.Random, &plan.Slots, &plan.Spots); err != nil {
			return err
		}
		plan.Mode, plan.Lead, plan.Stay, plan.Open, plan.Length = npcplan.Mode(mode), int(lead), int(stay), int(open), int(length)
		plan.From, plan.Until = dateOf(from), dateOf(until)
		plans[int(id)] = plan
	}
	if err := rows.Err(); err != nil {
		return err
	}
	npcplan.Set(plans)
	return nil
}
