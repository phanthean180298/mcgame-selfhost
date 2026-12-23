// Open-sourced by BaoLT

// Mount bonuses. The mount level gives whole values, and so does every form the player
// owns and that has not run out. The rank and the forms raise those values by a
// percentage: the panel text says the attributes of the mount rise by percent, so the
// percentage is taken from the mount, not from the whole character. Which form is
// shown, or whether the player rides, makes no difference, as the panel says.
package statfeature

import (
	"time"

	domainchar "mcgame-server/internal/domain/character"
)

const (
	mountLevelType  = 1
	mountRankType   = 2
	mountFormStays  = 1
	mountStatFields = 6
)

type mountStats struct {
	basic [mountStatFields]float64
	per   [mountStatFields]float64
}

var mountStatProps = [mountStatFields]int{
	domainchar.PropMaxHP, domainchar.PropAttack, domainchar.PropMagicAttack,
	domainchar.PropDefense, domainchar.PropMagicDef, domainchar.PropDebuffResist,
}

func (m *mountStats) add(basic, per [mountStatFields]float64) {
	for i := range basic {
		m.basic[i] += basic[i]
		m.per[i] += per[i]
	}
}

func (s *Service) addMountRow(total *mountStats, kind, level int) int {
	t := s.gameDataManager.FindMountByTypeAndLevel(kind, level)
	if t == nil {
		return 0
	}
	total.add(
		[mountStatFields]float64{t.LifeBasic, t.PhyAttackBasic, t.MagAttackBasic, t.PhyDefenseBasic, t.MagDefenseBasic, t.DebuffBasic},
		[mountStatFields]float64{t.LifePer, t.PhyAttackPer, t.MagAttackPer, t.PhyDefensePer, t.MagDefensePer, t.DebuffPer},
	)
	return int(t.DressID)
}

func (s *Service) ownedMountForms(state map[string]interface{}, rank int, nowMillis int64) map[int]bool {
	forms := map[int]bool{}
	for level := 0; level <= rank; level++ {
		if t := s.gameDataManager.FindMountByTypeAndLevel(mountRankType, level); t != nil && t.DressID > 0 {
			forms[int(t.DressID)] = true
		}
	}
	for key, raw := range stateValueAsMap(state, "extraDresses") {
		id, err := strconvAtoi(key)
		expiry, ok := floatValue(raw)
		if err == nil && ok && (expiry == mountFormStays || int64(expiry) > nowMillis) {
			forms[id] = true
		}
	}
	return forms
}

func (s *Service) applyMountBonus(bonuses *domainchar.EquipmentStatBonuses, state map[string]interface{}) {
	if bonuses == nil || len(state) == 0 || s.gameDataManager == nil {
		return
	}
	level, _ := intValue(state["lv"])
	rank, _ := intValue(state["upLv"])
	total := &mountStats{}
	s.addMountRow(total, mountLevelType, level)
	s.addMountRow(total, mountRankType, rank)
	for id := range s.ownedMountForms(state, rank, time.Now().UnixMilli()) {
		if t := s.gameDataManager.GetMountDress(id); t != nil {
			total.add(
				[mountStatFields]float64{t.LifeBasic, t.PhyAttackBasic, t.MagAttackBasic, t.PhyDefenseBasic, t.MagDefenseBasic, t.DebuffBasic},
				[mountStatFields]float64{t.LifePer, t.PhyAttackPer, t.MagAttackPer, t.PhyDefensePer, t.MagDefensePer, t.DebuffPer},
			)
		}
	}
	for i, prop := range mountStatProps {
		value := total.basic[i] * (1 + total.per[i]/100)
		if domainchar.UsesFloatBonus(prop) {
			bonuses.AddFloat(prop, value)
			continue
		}
		bonuses.AddFlat(prop, int(value+0.5))
	}
}
