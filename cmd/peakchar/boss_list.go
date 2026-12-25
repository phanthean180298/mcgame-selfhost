// Prints every boss (a monster placed with a boss flag, or on one of the floors) with the skills it can use and what
// the server understands of each: a table with tabs, one line per skill. Reads only.
package main

import (
	"fmt"
	"sort"
	"strings"

	appcombat "mcgame-server/internal/application/combat"
)

const lastCreature = 3000

func (w *world) listBossSkills() error {
	rules := appcombat.NewGamedataSkillAdapter(w.data)
	ids := []int{}
	for id := 1; id <= lastCreature; id++ {
		if w.data.GetCreature(id) != nil && len(rules.GetCreatureSkillIDs(id)) > 0 {
			ids = append(ids, id)
		}
	}
	sort.Ints(ids)
	for _, id := range ids {
		origin := "suy ra"
		if len(w.data.GetCreatureSkills(id)) > 0 {
			origin = "gốc"
		}
		for _, skillID := range rules.GetCreatureSkillIDs(id) {
			info := rules.GetSkillInfo(skillID)
			if info == nil || info.Template == nil {
				continue
			}
			buff := "-"
			if info.Buff != nil {
				buff = fmt.Sprintf("%+v", *info.Buff)
			}
			rule := "-"
			if info.Rule != nil {
				rule = fmt.Sprintf("%+v", *info.Rule)
			}
			text := strings.Join(strings.Fields(w.data.GetSkill(skillID).Description), " ")
			fmt.Printf("%d\t%s\t%s\t%d\t%s\tmp=%d target=%d area=%v/%d support=%v\t%s\t%s\t%s\n", id, w.data.GetCreature(id).Name, origin, skillID,
				info.Template.Name, info.Template.MPCost, info.CombatTarget, info.AreaType, info.AreaSize, info.Support, rule, buff, text)
		}
	}
	return nil
}
