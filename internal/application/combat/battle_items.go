// What an item does when it is used in a battle, with the numbers of its original text. Potions
// give a fixed amount, brewed medicines an amount for each level of the character, others a share
// of the target's limit; shields, the recovery of Tứ Phương Linh Động Hoàn and the traps leave a
// state whose id and size are those of the buff table. An item that is not listed cannot be used in
// a battle and stays in the bag. Where text and table disagree the text of the item counts: 2686
// guards against physical and 2687 against magic damage, both cleansing waters clear every bad state.
// 2684 says 1000 for each level but its recipe says 100, which fits its kind, so 100 counts. Trap 29 says 3 points, but its state both says and holds 10, which
// is also what the player sees while it lasts. Linh Lung (4015 to 4018) have a store of their own and are left out.
package combat

import (
	appitem "mcgame-server/internal/application/item"
	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/skill"
	"mcgame-server/internal/domain/stats"
)

const (
	allBadStates    = 1000
	medicineRounds  = 3
	trapRounds      = 10
	luckyBaitRounds = 5
	burnShare       = 10
)

type battleItem struct {
	targets    int
	onlyPlayer bool
	hpPerLevel int
	mpPerLevel int
	rule       combat.SkillRule
	buff       *combat.BuffRule
}

func medicineState(id int, effect combat.RoundEffect, size float64) *combat.BuffRule {
	rule := &combat.BuffRule{ID: id, Icon: true, Good: true, Rate: percentBase, Rounds: medicineRounds}
	rule.Add(effect, size)
	return rule
}

func manaShield(id int, share float64, magic bool) *combat.BuffRule {
	return &combat.BuffRule{
		ID: id, Icon: true, Good: true, Rate: percentBase, Rounds: medicineRounds,
		ShieldMP: share, ShieldHits: maxShieldHits, ShieldPhysical: !magic, ShieldMagic: magic,
	}
}

func catchHelp(id int, prop stats.PropID, size float64, rounds int) battleItem {
	return battleItem{onlyPlayer: true, buff: &combat.BuffRule{
		ID: id, Icon: true, Good: true, Rate: percentBase, Rounds: rounds,
		Props: []combat.BuffProp{{Prop: prop, Size: size, Flat: true}},
	}}
}

func spirit(points int) battleItem {
	return battleItem{onlyPlayer: true, rule: combat.SkillRule{HealSP: points}}
}

var battleItems = map[int]battleItem{
	1037: {rule: combat.SkillRule{Revive: true, HealHP: 20}},
	1136: {rule: combat.SkillRule{HealHP: 30, HealMP: 30}},
	1137: {rule: combat.SkillRule{FixedHP: 5000, HealHP: 30}},
	1138: {rule: combat.SkillRule{FixedMP: 5000, HealMP: 30}},
	1890: {rule: combat.SkillRule{Cleanse: allBadStates, CleanseOdd: percentBase}},
	3231: {rule: combat.SkillRule{Cleanse: allBadStates, CleanseOdd: percentBase}},
	2075: {rule: combat.SkillRule{LifeToMana: burnShare}},
	2076: {rule: combat.SkillRule{ManaToLife: burnShare}},
	2427: spirit(15),
	2430: spirit(20),
	2431: spirit(25),
	2568: spirit(35),
	2569: spirit(50),
	2432: {targets: 3, hpPerLevel: 60},
	2433: {targets: 3, mpPerLevel: 30},
	2434: {targets: 3, hpPerLevel: 75, buff: medicineState(1704, combat.EffectRegenFlat, 750)},
	2567: {targets: 3, hpPerLevel: 90},
	2684: {targets: 3, hpPerLevel: 100},
	2570: {hpPerLevel: 100, rule: combat.SkillRule{HealHP: 10}},
	2437: {rule: combat.SkillRule{FixedHP: 5000, HealHP: 25}},
	2685: {rule: combat.SkillRule{FixedHP: 7000, HealHP: 25}},
	2435: {targets: 2, buff: manaShield(1706, 25, true)},
	2436: {targets: 2, buff: manaShield(1705, 25, false)},
	2682: {targets: 2, buff: manaShield(1779, 30, true)},
	2683: {targets: 2, buff: manaShield(1780, 30, false)},
	2438: {targets: 2, buff: medicineState(1707, combat.EffectAbsorbPhysical, 35)},
	2439: {targets: 2, buff: medicineState(1708, combat.EffectAbsorbMagic, 35)},
	2686: {targets: 2, buff: medicineState(1781, combat.EffectAbsorbPhysical, 40)},
	2687: {targets: 2, buff: medicineState(1782, combat.EffectAbsorbMagic, 40)},
	2503: {rule: combat.SkillRule{HealHP: percentBase}},
	3032: {rule: combat.SkillRule{HealHP: percentBase, HealMP: percentBase}},
	3829: {rule: combat.SkillRule{HealHP: percentBase / 2, HealMP: percentBase / 2}},
	3297: {rule: combat.SkillRule{FixedMP: 1000}},
	3299: {rule: combat.SkillRule{FixedHP: 10000}},
	789:  catchHelp(562, stats.PropCatchPoints, 1, trapRounds),
	805:  catchHelp(563, stats.PropCatchPoints, 2, trapRounds),
	1481: catchHelp(563, stats.PropCatchPoints, 2, trapRounds),
	790:  catchHelp(564, stats.PropCatchPoints, 3, trapRounds),
	1480: catchHelp(564, stats.PropCatchPoints, 3, trapRounds),
	29:   catchHelp(571, stats.PropCatchPoints, 10, trapRounds),
	3399: catchHelp(2327, stats.PropCatchRate, 50, luckyBaitRounds),
	3400: catchHelp(2328, stats.PropCatchRate, 100, luckyBaitRounds),
}

func BattleItemEffect(templateID, level int) *combat.SkillInfo {
	item, known := battleItems[templateID]
	if !known {
		hp, mp := appitem.HealAmounts(templateID, level)
		if hp == 0 && mp == 0 {
			return nil
		}
		item.rule = combat.SkillRule{FixedHP: hp, FixedMP: mp}
	}
	rule := item.rule
	rule.FixedHP += item.hpPerLevel * max(level, 0)
	rule.FixedMP += item.mpPerLevel * max(level, 0)
	info := &combat.SkillInfo{
		Template:     &skill.SkillTemplate{ID: templateID, SkillType: skill.SkillTypeHeal},
		CombatTarget: combat.TargetTeam,
		AreaSize:     max(1, item.targets),
		Rule:         &rule,
		Buff:         item.buff,
		Support:      true,
	}
	if item.onlyPlayer {
		info.CombatTarget = combat.TargetTeamPlayer
	}
	if item.targets > 1 {
		info.AreaType = combat.AreaRandom
	}
	return info
}
