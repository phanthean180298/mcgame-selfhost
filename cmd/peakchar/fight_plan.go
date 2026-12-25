// The bosses the peak characters are tried on: Mehdi (NPC 1747) and Rada (NPC 2467) with the monsters and levels of the
// data, and the guard of floor 11 of the Endless Corridor, set up like the handlers of the game set them up.
package main

import (
	"context"
	"fmt"
	"strings"

	appcombat "mcgame-server/internal/application/combat"
	"mcgame-server/internal/application/corridor"
	domainpet "mcgame-server/internal/domain/pet"
)

const (
	npcMehdi      = 1747
	npcRada       = 2467
	corridorFloor = 11
	petSlots      = domainpet.TotalPetSkillSlots
)

func (w *world) monster(id, level, bossFlag int) appcombat.NPCTemplateData {
	enemy := appcombat.CalculateCreatureStats(w.data.GetCreature(id), level)
	enemy.ID, enemy.BossFlag = id, bossFlag
	return enemy
}

func (w *world) bosses() map[string][]appcombat.NPCTemplateData {
	sets := map[string][]appcombat.NPCTemplateData{}
	for name, npc := range map[string]int{"Mehdi": npcMehdi, "Rada": npcRada} {
		for _, row := range w.data.GetNpcCreaturesByNid(npc) {
			sets[name] = append(sets[name], w.monster(int(row.Cid), int(row.Level), int(row.BossFlag)))
		}
	}
	floor := corridor.FloorOf(corridorFloor)
	for _, id := range floor.Boss {
		sets["Hành Lang 11"] = append(sets["Hành Lang 11"], w.monster(id, floor.Level, 1))
	}
	for _, id := range floor.Creatures {
		sets["Hành Lang 11"] = append(sets["Hành Lang 11"], w.monster(id, floor.Level, 0))
	}
	return sets
}

func (w *world) fightAll(ctx context.Context, only string) error {
	var team []int64
	names := map[int64]string{}
	for _, plan := range plans {
		if only != "" && !strings.Contains(only, plan.name) {
			continue
		}
		owned, err := w.characters.FindByAccountID(ctx, plan.account)
		if err != nil {
			return err
		}
		for _, c := range owned {
			team, names[c.ID] = append(team, c.ID), c.Name
		}
	}
	bosses := w.bosses()
	for _, boss := range []string{"Mehdi", "Rada", "Hành Lang 11"} {
		for _, id := range team {
			if err := w.fight(ctx, fmt.Sprintf("%s alone against %s", names[id], boss), []int64{id}, bosses[boss]); err != nil {
				return err
			}
		}
		if len(team) < 2 {
			continue
		}
		if err := w.fight(ctx, "Together against "+boss, team, bosses[boss]); err != nil {
			return err
		}
	}
	return nil
}
