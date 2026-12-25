// Fights the peak characters against each other with their pets, both sides choosing the way the characters do against a
// boss. Shows what a change of the damage formula does to fights between strong players. Like the boss fights nothing is
// saved, and the round counter is turned back so that a duel longer than the server's limit is played to its end.
package main

import (
	"context"
	"fmt"
	"slices"

	"mcgame-server/internal/domain/combat"
)

const duelRepeats = 40

func (w *world) duelAll(ctx context.Context) error {
	var ids []int64
	names := map[int64]string{}
	for _, plan := range plans {
		owned, err := w.characters.FindByAccountID(ctx, plan.account)
		if err != nil {
			return err
		}
		for _, c := range owned {
			ids, names[c.ID] = append(ids, c.ID), c.Name
		}
	}
	for i, left := range ids {
		for _, right := range ids[i+1:] {
			if err := w.duel(ctx, fmt.Sprintf("%s against %s", names[left], names[right]), left, right); err != nil {
				return err
			}
		}
	}
	return nil
}

func (w *world) duel(ctx context.Context, title string, left, right int64) error {
	won, open, late, rounds, sum := 0, 0, 0, []int{}, map[string]*tally{}
	var fighters []*combat.Participant
	for range duelRepeats {
		a := w.newArena()
		battle, err := a.service.StartPVPBattle(ctx, left, right, fightMap, 0)
		if err != nil {
			return err
		}
		r, err := a.run(ctx, battle)
		if err != nil {
			return err
		}
		fighters, rounds = r.fighter, append(rounds, r.rounds)
		won += int(bit(r.won))
		open += int(bit(!r.ended))
		late += int(bit(r.rounds > serverLimit))
		for id, t := range r.blows {
			if sum[id] == nil {
				sum[id] = &tally{skills: map[string]int{}}
			}
			sum[id].add(t)
		}
	}
	slices.Sort(rounds)
	fmt.Printf("\n## %s\n  first won %d of %d, not ended %d, longer than %d rounds %d, rounds %d to %d, middle %d\n",
		title, won, duelRepeats, open, serverLimit, late, rounds[0], rounds[len(rounds)-1], rounds[len(rounds)/2])
	report(fighters, sum)
	return nil
}
