// The event hours and the multipliers with a time limit. A timed multiplier replaces the standing one while it runs;
// nothing has to happen at its end, each reading looks at the clock.
package store

import (
	"context"
	"time"

	"mcgame-server/internal/domain/eventplan"
)

type TimedMultiplier struct {
	Exp, Drop, Gold  float64
	StartsAt, EndsAt time.Time
}

func (s *Store) refreshEvents(ctx context.Context) error {
	rows, err := s.pool.Query(ctx, `select code, days, opens, length_minutes, every_weeks, first_day, from_date, until_date, live_from, stopped_at
		from public.list_event_schedule() where is_built`)
	if err != nil {
		return err
	}
	defer rows.Close()
	plans := map[string]eventplan.Plan{}
	for rows.Next() {
		var (
			code                              string
			days, opens                       []int16
			length, weeks                     int16
			first, from, until, live, stopped *time.Time
		)
		if err := rows.Scan(&code, &days, &opens, &length, &weeks, &first, &from, &until, &live, &stopped); err != nil {
			return err
		}
		plan := eventplan.Plan{
			Length: int(length), EveryWeeks: int(weeks), FirstDay: dateOf(first), From: dateOf(from), Until: dateOf(until),
			LiveFrom: momentOf(live), StoppedAt: momentOf(stopped),
		}
		for _, day := range days {
			plan.Days = append(plan.Days, time.Weekday(day))
		}
		for _, open := range opens {
			plan.Opens = append(plan.Opens, int(open))
		}
		plans[code] = plan
	}
	if err := rows.Err(); err != nil {
		return err
	}
	eventplan.Set(plans)
	return nil
}

func dateOf(date *time.Time) time.Time {
	if date == nil {
		return time.Time{}
	}
	return time.Date(date.Year(), date.Month(), date.Day(), 0, 0, 0, 0, eventplan.Zone)
}

func momentOf(moment *time.Time) time.Time {
	if moment == nil {
		return time.Time{}
	}
	return *moment
}

func (s *Store) refreshTimedMultipliers(ctx context.Context) error {
	rows, err := s.pool.Query(ctx, `select exp_rate::float8, drop_rate::float8, gold_rate::float8, starts_at, ends_at from public.list_timed_multipliers()`)
	if err != nil {
		return err
	}
	defer rows.Close()
	list := []TimedMultiplier{}
	for rows.Next() {
		one := TimedMultiplier{}
		if err := rows.Scan(&one.Exp, &one.Drop, &one.Gold, &one.StartsAt, &one.EndsAt); err != nil {
			return err
		}
		list = append(list, one)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	s.write(func(snap *snapshot) { snap.TimedMultipliers = list })
	return nil
}

func (s snapshot) multipliersAt(now time.Time) TimedMultiplier {
	for _, timed := range s.TimedMultipliers {
		if !now.Before(timed.StartsAt) && now.Before(timed.EndsAt) {
			return timed
		}
	}
	return TimedMultiplier{Exp: s.ExpMultiplier, Drop: s.DropMultiplier, Gold: s.GoldMultiplier}
}

func (s *Store) ExpMultiplier() float64  { return s.read().multipliersAt(time.Now()).Exp }
func (s *Store) DropMultiplier() float64 { return s.read().multipliersAt(time.Now()).Drop }
func (s *Store) GoldMultiplier() float64 { return s.read().multipliersAt(time.Now()).Gold }

func (s *Store) ExtraExpUntil() (time.Time, bool) {
	timed := s.read().multipliersAt(time.Now())
	return timed.EndsAt, !timed.EndsAt.IsZero() && timed.Exp > 1
}
