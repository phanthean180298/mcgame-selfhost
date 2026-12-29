// The rules of the original game a made character has to keep. Every thing is checked before it is written, and
// "peakchar -check" reads finished characters against the same rules. Sources: docs/memory/rules-for-made-characters.md.
// Class rank: quests of level 10, 40, 80, 119 and 150. Quality, prefix and color lines belong to weapons, armour, jewels,
// pet gear and wings with no color of their own; gloves, tools and rods stay white but may have stars and gems.
// Rank 8 of the main magic weapon needs weapon level 20, and weapon level 16 needs character level 100.
package main

import (
	"fmt"
	"slices"
	"strconv"

	domainitem "mcgame-server/internal/domain/item"
	domainmw "mcgame-server/internal/domain/magicweapon"
	domainpet "mcgame-server/internal/domain/pet"
	domainfeature "mcgame-server/internal/domain/statfeature"
	"mcgame-server/internal/gamedata/models"
)

const (
	kindJewel, kindPetGear, kindFlyer, kindCostume = 4, 9, 10, 11
	kindGlove, kindWing                            = 12, 13
	rebirthRank                                    = 10
	sublimeFrom                                    = 50
	weaponHighFrom                                 = 100
	starGrowthLeast                                = 0.01
)

var (
	classRanks   = []struct{ level, rank int }{{150, 5}, {119, 4}, {80, 3}, {40, 2}, {10, 1}}
	qualityKinds = []int{1, 2, 3, kindJewel, kindPetGear, kindWing}
	starKinds    = []int{1, 2, 3, kindJewel, kindPetGear, kindGlove, kindWing}
	gemKinds     = []int{1, 2, 3, kindJewel, kindGlove, kindWing}
	vipGloves    = []int{1127, 1131}
	featureFrom  = map[string]int{
		domainfeature.FeatureStoneSeal: 50, domainfeature.FeatureStars: 80, domainfeature.FeatureFairy: 80,
		domainfeature.FeatureAwakening: 80, domainfeature.FeaturePetSoul: 80,
	}
	rebornFeatures = []string{domainfeature.FeatureMount, domainfeature.FeatureMagicArray}
)

type owner struct {
	level  int
	vip    bool
	reborn bool
}

func classRankAt(level int) int {
	for _, step := range classRanks {
		if level >= step.level {
			return step.rank
		}
	}
	return 0
}

func (o owner) skillFault(row *models.SkillTemplate) string {
	rank := int(row.ReqCL)
	switch {
	case int(row.ReqLevel) > o.level:
		return fmt.Sprintf("skill %d %s %d needs level %d", int(row.ID), row.Name, int(row.Level), int(row.ReqLevel))
	case rank == rebirthRank && !o.reborn:
		return fmt.Sprintf("skill %d %s needs a rebirth", int(row.ID), row.Name)
	case rank != rebirthRank && rank > classRankAt(o.level):
		return fmt.Sprintf("skill %d %s %d needs class rank %d, level %d allows %d", int(row.ID), row.Name, int(row.Level), rank, o.level, classRankAt(o.level))
	}
	return ""
}

func (o owner) featureFault(key string) string {
	if from := featureFrom[key]; from > o.level {
		return fmt.Sprintf("feature %s opens at level %d", key, from)
	}
	if slices.Contains(rebornFeatures, key) && !o.reborn {
		return fmt.Sprintf("feature %s needs a rebirth", key)
	}
	return ""
}

func (o owner) petFaults(p *domainpet.Pet, tpl *models.CreatureTemplate) []string {
	faults := []string{}
	if int(tpl.UseLv) > o.level {
		faults = append(faults, fmt.Sprintf("pet %s needs an owner of level %d", tpl.Name, int(tpl.UseLv)))
	}
	if p.Level > o.level+petLead {
		faults = append(faults, fmt.Sprintf("pet %s has level %d", tpl.Name, p.Level))
	}
	if p.UpgradeNum > 0 && p.GrowRateAdd < starGrowthLeast {
		faults = append(faults, fmt.Sprintf("pet %s has %d stars without growth", tpl.Name, p.UpgradeNum))
	}
	return faults
}

func takesQuality(tpl *models.EquiptTemplateTemplate) bool {
	return tpl.Color < 0 && slices.Contains(qualityKinds, int(tpl.Kind))
}

func number(it *domainitem.Item, key string) int {
	value, _ := strconv.ParseFloat(fmt.Sprint(it.Properties[key]), 64)
	return int(value)
}

func (o owner) gearFaults(it *domainitem.Item, tpl *models.EquiptTemplateTemplate) []string {
	faults, kind, wearer := []string{}, int(tpl.Kind), o.level
	add := func(bad bool, text string, args ...any) {
		if bad {
			faults = append(faults, fmt.Sprintf("gear %d %s: ", int(tpl.ID), tpl.Name)+fmt.Sprintf(text, args...))
		}
	}
	if kind == kindPetGear {
		wearer += petLead
	}
	add(int(tpl.ReqLevel) > wearer, "needs level %d", int(tpl.ReqLevel))
	add(slices.Contains(vipGloves, int(tpl.ID)) && !o.vip, "is for VIP only")
	if kind == domainmw.ItemKind {
		return append(faults, o.weaponFaults(it, tpl)...)
	}
	if !takesQuality(tpl) {
		colored := tpl.Color < 0 && (it.ColorCode > 1 || number(it, "color") > 0)
		add(colored || number(it, "q") > 0 || number(it, "preNameType") > 0 || number(it, "activeProp") > 0, "has no quality, prefix or color lines")
	}
	add(it.StarLevel > 0 && !slices.Contains(starKinds, kind), "has no stars")
	add(number(it, "t1") > 0 && !slices.Contains(gemKinds, kind), "has no holes")
	if text, _ := it.Properties["flag"].(string); text != "" && kind != kindPetGear {
		add(int(tpl.ReqLevel) < sublimeFrom || kind > kindJewel, "cannot be sublimated")
	}
	return faults
}

func (o owner) weaponFaults(it *domainitem.Item, tpl *models.EquiptTemplateTemplate) []string {
	if !domainmw.IsMainTemplate(tpl) {
		return nil
	}
	faults := []string{}
	if it.StarLevel >= domainmw.UpgradeNumPlayerLevel100 && o.level < weaponHighFrom {
		faults = append(faults, fmt.Sprintf("magic weapon %s of level %d needs level %d", tpl.Name, it.StarLevel, weaponHighFrom))
	}
	if it.StarLevel < domainmw.StageEightLevel && domainmw.PropFloat(it, domainmw.PropKeyMainPropNum1) > domainmw.RankLimit(tpl.MainPropNum1, domainmw.RankSeven) {
		faults = append(faults, fmt.Sprintf("magic weapon %s of level %d has the numbers of rank 8", tpl.Name, it.StarLevel))
	}
	if it.ColorCode != domainmw.LevelColorCode(it.StarLevel) {
		faults = append(faults, fmt.Sprintf("magic weapon %s of level %d has color %d", tpl.Name, it.StarLevel, it.ColorCode))
	}
	return faults
}
