// Open-sourced by BaoLT

// GamedataSkillAdapter bridges the gamedata skill templates to the combat domain SkillGetter interface.
// Maps models.SkillTemplate fields to SkillInfo used by TurnProcessor.
// A pet skill aimed at "the own player" works on the pet itself unless its text names the
// master. Falls back to hardcoded DefaultSkillTemplates for basic skills (1001-1005).
package combat

import (
	"regexp"
	"strings"
	"sync"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/skill"
	"mcgame-server/internal/gamedata"
	gamedatamodels "mcgame-server/internal/gamedata/models"
)

const (
	gamedataTypeClose       = 1
	gamedataTypeRemote      = 2
	gamedataTypeMagic       = 3
	gamedataTypeMagicBullet = 4
	gamedataTypeMagicHeal   = 5
	gamedataTypeStateAdd    = 6
	gamedataTypeStateDel    = 7
	gamedataTypeFuncHurt    = 8
	gamedataTypeFuncRecover = 9
	gamedataTypeDefender    = 10

	defaultObservedImpactEffect = 2080130010008
)

type GamedataSkillAdapter struct {
	manager *gamedata.Manager
	built   sync.Map
}

type skillSource struct {
	skill *gamedatamodels.SkillTemplate
	buff  *gamedatamodels.BuffTemplate
}

func NewGamedataSkillAdapter(manager *gamedata.Manager) *GamedataSkillAdapter {
	return &GamedataSkillAdapter{manager: manager}
}

func (a *GamedataSkillAdapter) GetSkillInfo(skillID int) *combat.SkillInfo {
	if a.manager == nil {
		return a.fallbackSkillInfo(skillID)
	}

	tpl := a.manager.GetSkill(skillID)
	if tpl == nil {
		return a.fallbackSkillInfo(skillID)
	}

	source := skillSource{skill: tpl, buff: a.manager.GetBuff(int(tpl.BuffID))}
	if known, ok := a.built.Load(source); ok {
		return known.(*combat.SkillInfo)
	}
	info := buildSkillInfoFromGamedata(tpl, source.buff)
	if mixed := a.mixedState(tpl); mixed != nil {
		info.Buff = mixed
	}
	a.built.Store(source, info)
	return info
}

func buildSkillInfoFromGamedata(tpl *gamedatamodels.SkillTemplate, buff *gamedatamodels.BuffTemplate) *combat.SkillInfo {
	skillEffID := int(tpl.SkillEffID)
	if skillEffID == 0 {
		skillEffID = resolveSkillEffectID(int(tpl.Type))
	}
	st := &skill.SkillTemplate{
		ID:            int(tpl.ID),
		Name:          tpl.Name,
		SkillType:     mapSkillType(int(tpl.Type)),
		TargetType:    mapTargetType(int(tpl.TargetType)),
		AttackCount:   resolveAttackCount(tpl.AttackNum),
		FrontEffID:    int(tpl.FrontEffID),
		AttackEffID:   int(tpl.AttackEffID),
		SkillEffID:    skillEffID,
		BulletID:      int(tpl.BulletID),
		MPCost:        int(tpl.UseMP),
		SPCost:        int(tpl.UseSP),
		Cooldown:      0,
		Range:         skillRangeOf(tpl),
		RequiredLevel: int(tpl.ReqLevel),
		Description:   tpl.Description,
		Element:       int(tpl.Element),
		Chain:         chainKindOf(tpl),
		ChainGrowth:   chainGrowthOf(tpl.Description),
		LongChain:     longChains[tpl.CodeName],
	}

	rule := buildSkillRule(tpl)
	support := isSupport(int(tpl.Type), rule) || helpsOwnPet(tpl)
	if !support && isSupportKind(int(tpl.Type)) && magicWords.MatchString(tidyText(tpl.Description)) {
		st.SkillType = skill.SkillTypeMagic
	}
	st.Multiplier = (rule.MinRate + rule.MaxRate) / 2

	state := buildBuffRule(buff, tpl)
	if !support || state != nil || hasEffect(rule) {
		addTableCost(rule, tpl)
	}

	return &combat.SkillInfo{
		Template:     st,
		CombatTarget: combatTarget(tpl),
		Close:        int(tpl.Type) == gamedataTypeClose,
		AreaType:     areaTypeOf(tpl),
		AreaSize:     resolveAreaSize(int(tpl.TargetNum)),
		Rule:         rule,
		Buff:         state,
		Support:      support,
		WhenAllyFell: strings.Contains(tidyText(tpl.Description), "chết đi"),
		OnlyPartner:  coupleSkills[tpl.CodeName],
	}
}

var magicWords = regexp.MustCompile(`% (?:sát thương |tấn công |công kích )?(?:ma pháp|pháp thuật|công mp)`)

var outrightKill = regexp.MustCompile(`giết|tiêu diệt|trảm sát|hạ gục|tất sát|thích sát|đòn chí mạng`)

func revivesByText(text string) bool {
	return strings.Contains(tidyText(text), "hồi sinh")
}

func onlyDrains(rule combat.SkillRule, text string) bool {
	return (rule.DrainMP > 0 || rule.DrainSP > 0 || rule.ManaNow > 0) && !strings.Contains(tidyText(text), "sát thương")
}

func combatTarget(tpl *gamedatamodels.SkillTemplate) combat.TargetType {
	if onlyOwnPet(tpl) {
		return combat.TargetSelfPet
	}
	kind := int(tpl.Type)
	if kind == summonSkill && revivesByText(tpl.Description) {
		return combat.TargetTeam
	}
	if int(tpl.TargetType) == othersTarget && (kind == gamedataTypeMagicHeal || kind == gamedataTypeStateAdd) {
		return combat.TargetTeam
	}
	if kind == gamedataTypeDefender {
		return combat.TargetTeam
	}
	target := mapCombatTargetType(int(tpl.TargetType))
	if target == combat.TargetSelfPlayer && tpl.CreKind != "" && !strings.Contains(tidyText(tpl.Description), "chủ nhân") {
		return combat.TargetSelf
	}
	return target
}

func isSupportKind(kind int) bool {
	switch kind {
	case gamedataTypeMagicHeal, gamedataTypeStateAdd, gamedataTypeStateDel, gamedataTypeFuncRecover, gamedataTypeDefender:
		return true
	default:
		return false
	}
}

func isSupport(kind int, rule *combat.SkillRule) bool {
	return (isSupportKind(kind) || kind == summonSkill) && rule.MaxRate == 0
}

func buildSkillRule(tpl *gamedatamodels.SkillTemplate) *combat.SkillRule {
	kind := int(tpl.Type)
	rule := parseSkillText(kind, tpl.Description)
	addSourcedRule(&rule, tpl)
	addTextExtras(&rule, tpl)
	rule.RepeatOdds = repeatOdds(tpl.Description)
	switch {
	case kind == summonSkill:
		return &combat.SkillRule{Revive: revivesByText(tpl.Description)}
	case kind == killSkill && rule.MaxRate == 0 && outrightKill.MatchString(tidyText(tpl.Description)):
		rule.MinRate, rule.MaxRate, rule.KillChance = 1, 1, percentBase
	case kind == gamedataTypeMagicHeal || kind == gamedataTypeFuncRecover:
		if !rule.Heals() && rule.Cleanse == 0 {
			rule.HealPower = percentBase
		}
	case kind == gamedataTypeStateDel:
		if rule.Cleanse == 0 && !strings.Contains(tpl.Description, "%") {
			rule.Cleanse, rule.CleanseOdd = 1, percentBase
		}
	case !isSupportKind(kind) && !helpsOwnPet(tpl) && !rule.Hurts() && !onlyDrains(rule, tpl.Description):
		rule.MinRate, rule.MaxRate = 1, 1
	}
	return &rule
}

func (a *GamedataSkillAdapter) fallbackSkillInfo(skillID int) *combat.SkillInfo {
	tpl := skill.GetSkillTemplate(skillID)
	if tpl == nil {
		return nil
	}
	return &combat.SkillInfo{
		Template:     tpl,
		CombatTarget: combat.TargetEnemy,
		AreaType:     combat.AreaNone,
		AreaSize:     1,
	}
}

func mapSkillType(gamedataType int) skill.SkillType {
	switch gamedataType {
	case gamedataTypeClose, gamedataTypeRemote:
		return skill.SkillTypePhysical
	case gamedataTypeMagic, gamedataTypeMagicBullet:
		return skill.SkillTypeMagic
	case gamedataTypeMagicHeal, gamedataTypeFuncRecover:
		return skill.SkillTypeHeal
	case gamedataTypeStateAdd:
		return skill.SkillTypeBuff
	case gamedataTypeStateDel:
		return skill.SkillTypeDebuff
	case gamedataTypeFuncHurt:
		return skill.SkillTypePhysical
	case gamedataTypeDefender:
		return skill.SkillTypeBuff
	default:
		return skill.SkillTypePhysical
	}
}

func mapTargetType(gamedataTarget int) skill.TargetType {
	switch gamedataTarget {
	case 1:
		return skill.TargetTypeSelf
	case 2, 3:
		return skill.TargetTypeSelf
	case 4, 5, 6, 7:
		return skill.TargetTypeSingle
	case 8, 9, 10:
		return skill.TargetTypeAlly
	case 11:
		return skill.TargetTypeAOE
	case 12:
		return skill.TargetTypeSingle
	default:
		return skill.TargetTypeSingle
	}
}

func mapCombatTargetType(gamedataTarget int) combat.TargetType {
	switch gamedataTarget {
	case 1:
		return combat.TargetSelf
	case 2:
		return combat.TargetSelfPlayer
	case 3:
		return combat.TargetSelfPet
	case 4:
		return combat.TargetEnemy
	case 5:
		return combat.TargetEnemyPlayer
	case 6:
		return combat.TargetEnemyCreature
	case 7:
		return combat.TargetEnemyNoBoss
	case 8:
		return combat.TargetTeam
	case 9:
		return combat.TargetTeamPlayer
	case 10:
		return combat.TargetTeamPet
	case 11:
		return combat.TargetAnyone
	case 12:
		return combat.TargetPlayer
	default:
		return combat.TargetEnemy
	}
}

func mapAreaType(areaAttack int) combat.AreaType {
	switch areaAttack {
	case 1:
		return combat.AreaVertical
	case 2:
		return combat.AreaHorizontal
	case 3:
		return combat.AreaCross
	case 4:
		return combat.AreaRandom
	default:
		return combat.AreaNone
	}
}

func resolveAreaSize(targetNum int) int {
	if targetNum <= 0 {
		return 1
	}
	return targetNum
}

func resolveAttackCount(attackNum float64) int {
	if attackNum < 1 {
		return 1
	}
	return int(attackNum)
}

func resolveSkillEffectID(gamedataType int) int {
	switch gamedataType {
	case gamedataTypeClose,
		gamedataTypeRemote,
		gamedataTypeMagic,
		gamedataTypeMagicBullet,
		gamedataTypeFuncHurt:
		return defaultObservedImpactEffect
	default:
		return 0
	}
}

var closeGemForms = map[string]bool{"SKILL1000723": true, "SKILL1000724": true}

func skillRangeOf(tpl *gamedatamodels.SkillTemplate) int {
	if closeGemForms[tpl.CodeName] {
		return mapSkillRange(gamedataTypeClose)
	}
	return mapSkillRange(int(tpl.Type))
}

func mapSkillRange(gamedataType int) int {
	switch gamedataType {
	case gamedataTypeClose:
		return 1
	case gamedataTypeRemote,
		gamedataTypeMagic,
		gamedataTypeMagicBullet,
		gamedataTypeMagicHeal,
		gamedataTypeStateAdd,
		gamedataTypeStateDel,
		gamedataTypeFuncHurt,
		gamedataTypeFuncRecover,
		gamedataTypeDefender:
		return 2
	default:
		return 0
	}
}
