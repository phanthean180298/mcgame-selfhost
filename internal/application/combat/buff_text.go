// Reads the state a skill leaves behind from the buff table. A stat buff carries its
// numbers in prop1..6; where the table left them out they are only in the text, so the
// text is read. The table keeps some lowering buffs as positive numbers; the text decides
// the sign. A state whose size is written nowhere stays without effect.
package combat

import (
	"regexp"
	"strings"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/stats"
	"mcgame-server/internal/gamedata/models"
)

const (
	buffControl     = 1
	buffRecover     = 2
	buffStats       = 3
	buffBleed       = 5
	buffPoison      = 6
	buffRecoverLite = 7
	buffShield      = 9
	buffSilence     = 10
	buffAbsorb      = 11
	buffNoHealing   = 13
	buffReflectHit  = 14
	buffLostHP      = 17
	buffCutReflect  = 19
	buffReflect     = 20
	buffFinalCut    = 22
	buffProc        = 23

	kindPhysical  = 1
	kindMagic     = 2
	noLimit       = 9000
	maxShieldHits = 3
	propResistOld = 100
)

var controlStatus = map[int]combat.StatusEffectType{
	10: combat.StatusDizzy, 20: combat.StatusRebellion, 30: combat.StatusSleep,
	70: combat.StatusStone, 110: combat.StatusRebellion, 130: combat.StatusTaunt, 140: combat.StatusRebellion, 120: combat.StatusDizzy,
}

type stateRate struct{ resist, boost stats.PropID }

const (
	poisonState    = 40
	paralysisState = 70
)

var stateRates = map[int]stateRate{
	10: {stats.PropResistStun, stats.PropStunAcc}, 20: {stats.PropResistConfuse, stats.PropConfuseAcc},
	30: {stats.PropResistSleep, stats.PropSleepAcc}, poisonState: {stats.PropResistPoison, stats.PropPoisonAcc},
	paralysisState: {stats.PropResistLight, stats.PropLightAcc},
	110:            {stats.PropResistRage, stats.PropRageAcc}, 130: {stats.PropResistRage, stats.PropRageAcc},
}

var (
	changeWords = regexp.MustCompile(`(tăng|giảm|\+|-)[^\d%.;,+-]{0,60}?(\d+(?:[.,]\d+)?)\s*(%|điểm)?\s*([^\d%;+-]{0,70})`)
	nameFirst   = regexp.MustCompile(`([^\d%.;,:]{4,50}?)\s*(tăng|giảm|\+|-)\s*(\d+(?:[.,]\d+)?)\s*%`)
	lastsWords  = regexp.MustCompile(`(?:duy trì|kéo dài|hiệu quả|trong)[^.\d]{0,12}(\d+) (?:lượt|hiệp)`)
	oddsWords   = regexp.MustCompile(`(\d+(?:[.,]\d+)?)\s*%\s*(?:tỉ lệ|tỷ lệ|xác suất|xác xuất|làm|gây|khiến|đưa)|(?:tỉ lệ|tỷ lệ|xác suất)(?: là)?\s*(\d+(?:[.,]\d+)?)\s*%`)
	moreHurt    = regexp.MustCompile(`nhận thêm (\d+)% sát thương`)
	bothHurt    = regexp.MustCompile(`khi tấn công và bị tấn công tăng thêm (\d+)%`)
	lessTaken   = regexp.MustCompile(`giảm (\d+)% sát thương mục tiêu nhận được`)
	lessHealing = regexp.MustCompile(`giảm (\d+)% tác dụng trị liệu`)
	lostPerLife = regexp.MustCompile(`giảm 1%[^\d]{0,8}tăng (\d+(?:[.,]\d+)?)%`)
)

type statWord struct {
	words string
	props []stats.PropID
}

var statWords = []statWord{
	{"chính xác cơ bản của debuff", []stats.PropID{stats.PropDebuffHit}}, {"debuff chính xác", []stats.PropID{stats.PropDebuffHit}},
	{"kháng trạng thái", []stats.PropID{stats.PropResistDebuff}}, {"kháng debuff", []stats.PropID{stats.PropResistDebuff}}, {"debuff kháng", []stats.PropID{stats.PropResistDebuff}},
	{"miễn tử", []stats.PropID{stats.PropDeathImmune}},
	{"miễn giảm sát thương vật lý ma pháp", []stats.PropID{stats.PropPhysDmgCut, stats.PropMagDmgCut}},
	{"miễn giảm sát thương vật lý và ma pháp", []stats.PropID{stats.PropPhysDmgCut, stats.PropMagDmgCut}},
	{"giảm sát thương vật", []stats.PropID{stats.PropPhysDmgCut}}, {"giảm sát thương ma pháp", []stats.PropID{stats.PropMagDmgCut}},
	{"miễn giảm", []stats.PropID{stats.PropPhysDmgCut, stats.PropMagDmgCut}}, {"giảm sát thương", []stats.PropID{stats.PropPhysDmgCut, stats.PropMagDmgCut}},
	{"miễn sát thương", []stats.PropID{stats.PropPhysDmgCut, stats.PropMagDmgCut}},
	{"xuyên", []stats.PropID{stats.PropDefy}}, {"xpn", []stats.PropID{stats.PropDefy}}, {"bỏ qua phòng ngự", []stats.PropID{stats.PropDefy}},
	{"phòng ngự vật lý ma pháp", []stats.PropID{stats.PropPhysDef, stats.PropMagDef}},
	{"phòng ngự vật lý", []stats.PropID{stats.PropPhysDef}}, {"phòng thủ vật lý", []stats.PropID{stats.PropPhysDef}}, {"phòng vl", []stats.PropID{stats.PropPhysDef}}, {"phòng vật lý", []stats.PropID{stats.PropPhysDef}},
	{"phòng ngự ma pháp", []stats.PropID{stats.PropMagDef}}, {"phòng ngự pháp", []stats.PropID{stats.PropMagDef}},
	{"phòng ngự", []stats.PropID{stats.PropPhysDef, stats.PropMagDef}}, {"phòng thủ", []stats.PropID{stats.PropPhysDef, stats.PropMagDef}},
	{"tốc độ", []stats.PropID{stats.PropSpeed}}, {"liên kích và bạo kích", []stats.PropID{stats.PropCombo, stats.PropCritRate}},
	{"liên kích", []stats.PropID{stats.PropCombo}}, {"phản kích", []stats.PropID{stats.PropCounter}}, {"bạo kích", []stats.PropID{stats.PropCritRate}},
	{"né tránh", []stats.PropID{stats.PropDodge}}, {"chính xác", []stats.PropID{stats.PropAccuracy}},
	{"tấn công ma pháp", []stats.PropID{stats.PropMagAtk}}, {"công kích pháp thuật", []stats.PropID{stats.PropMagAtk}}, {"công kích ma pháp", []stats.PropID{stats.PropMagAtk}}, {"công mp", []stats.PropID{stats.PropMagAtk}},
	{"tấn công vật lý", []stats.PropID{stats.PropPhysAtk}}, {"công kích vật lý", []stats.PropID{stats.PropPhysAtk}}, {"công vl", []stats.PropID{stats.PropPhysAtk}},
	{"tấn công", []stats.PropID{stats.PropPhysAtk, stats.PropMagAtk}}, {"công kích", []stats.PropID{stats.PropPhysAtk, stats.PropMagAtk}}, {"lực công", []stats.PropID{stats.PropPhysAtk, stats.PropMagAtk}},
	{"giới hạn hp", []stats.PropID{stats.PropHP}},
}

func buildBuffRule(buff *models.BuffTemplate, skill *models.SkillTemplate) *combat.BuffRule {
	text, skillText := "", tidyText(skill.Description)
	rule := &combat.BuffRule{ID: -int(skill.ID), Rate: skill.BuffRate, Rounds: int(skill.BuffRound)}
	if buff != nil {
		text = tidyText(buff.Description)
		rule.ID, rule.Icon = int(buff.ID), int(buff.IconCode) > 0
		readBuff(rule, buff, text, skillText)
	} else {
		readDamagePerRound(rule, skillText)
		rule.Rate = oddsOf(skillText)
	}
	addSourcedState(rule, skill)
	addStateExtras(rule, skill, text, skillText)
	if rule.Empty() {
		return nil
	}
	if rule.Rate <= 0 {
		rule.Rate = oddsOf(skillText)
	}
	if rule.Rounds <= 0 {
		rule.Rounds = roundsOf(skillText)
		if buff != nil && int(buff.Kind) == buffLostHP {
			rule.Rounds = wholeBattle
		}
	}
	rule.BossWeaker = bossWords.MatchString(text + " " + skillText)
	return rule
}

func oddsOf(text string) float64 {
	if m := oddsWords.FindStringSubmatch(text); m != nil {
		return number(m[1] + m[2])
	}
	return percentBase
}

func roundsOf(text string) int {
	if m := lastsWords.FindStringSubmatch(text); m != nil {
		return int(number(m[1]))
	}
	return 1
}

func readBuff(rule *combat.BuffRule, buff *models.BuffTemplate, text, skillText string) {
	size := buff.EffectNum
	switch int(buff.Kind) {
	case buffControl:
		rule.Status = controlStatus[int(buff.State)]
		rule.Resist, rule.Boost = stateRates[int(buff.State)].resist, stateRates[int(buff.State)].boost
		if rule.Status == combat.StatusNormal {
			readDamagePerRound(rule, text)
		}
	case buffSilence:
		rule.Status = combat.StatusSilence
	case buffRecover, buffRecoverLite:
		rule.Good = true
		readRecovery(rule, text)
	case buffStats:
		readStats(rule, buff, text, skillText)
	case buffBleed, buffPoison:
		rule.Bleed = int(buff.Kind) == buffBleed
		if !rule.Bleed {
			rule.Resist, rule.Boost = stateRates[poisonState].resist, stateRates[poisonState].boost
		}
		readDamagePerRound(rule, text)
		if !rule.HasDot() {
			readDamagePerRound(rule, skillText)
		}
	case buffShield:
		rule.Good = true
		if size > 0 && size < noLimit {
			rule.ShieldMP, rule.ShieldHits = size, maxShieldHits
			rule.ShieldPhysical, rule.ShieldMagic = int(buff.Type) != kindMagic, int(buff.Type) != kindPhysical
		}
	case buffAbsorb:
		rule.Good = true
		readAbsorb(rule, buff, size)
	case buffNoHealing:
		rule.Add(combat.EffectHealReceived, -percentBase)
	case buffReflectHit:
		rule.Good = true
		readReflectHit(rule, size, text)
	case buffLostHP:
		rule.Good = true
		if m := lostPerLife.FindStringSubmatch(text); m != nil {
			rule.Add(combat.EffectLostHPPhysical, number(m[1]))
		}
	case buffCutReflect:
		rule.Good = true
		if size > 0 && size < noLimit {
			rule.Add(combat.EffectCutDamage, size)
			rule.Add(combat.EffectReflect, size)
		}
	case buffReflect:
		rule.Good = true
		if named := textPercent.FindStringSubmatch(text); named != nil {
			size = number(named[3])
		}
		rule.Add(combat.EffectReflect, size)
	case buffFinalCut:
		rule.Good = true
		rule.Add(combat.EffectCutDamage, size)
	case buffProc:
		rule.Good = true
		readProc(rule, text)
	}
}

func readAbsorb(rule *combat.BuffRule, buff *models.BuffTemplate, size float64) {
	if size > noLimit {
		size = noLimit
	}
	if int(buff.Type) != kindMagic {
		rule.Add(combat.EffectAbsorbPhysical, size)
	}
	if int(buff.Type) != kindPhysical {
		rule.Add(combat.EffectAbsorbMagic, size)
	}
}

func readReflectHit(rule *combat.BuffRule, size float64, text string) {
	rule.Add(combat.EffectReflectPhysical, percentBase)
	if strings.Contains(text, "giới hạn mp") {
		rule.ReflectCapMP = size
	} else if size > 0 && size < noLimit && strings.Contains(text, "điểm") {
		rule.ReflectCap = int(size)
	}
}

func readStats(rule *combat.BuffRule, buff *models.BuffTemplate, text, skillText string) {
	ids := []float64{buff.Prop1, buff.Prop2, buff.Prop3, buff.Prop4, buff.Prop5, buff.Prop6}
	sizes := []float64{buff.PropNum1, buff.PropNum2, buff.PropNum3, buff.PropNum4, buff.PropNum5, buff.PropNum6}
	words := strings.NewReplacer("miễn giảm", "", "giảm sát thương", "").Replace(text)
	lowers := strings.Contains(words, "giảm") && !strings.Contains(words, "tăng")
	for i, id := range ids {
		if id <= 0 || int(id) == propResistOld || sizes[i] == 0 {
			continue
		}
		size := sizes[i]
		if lowers && size > 0 {
			size = -size
		}
		rule.Props = append(rule.Props, combat.BuffProp{Prop: stats.PropID(int(id)), Size: size, Flat: int(buff.PercentFlag) != 1})
	}
	if len(rule.Props) == 0 {
		readStatText(rule, text)
	}
	if rule.Empty() {
		readStatText(rule, skillText)
	}
	rule.Good = goodFor(rule)
}

func goodFor(rule *combat.BuffRule) bool {
	total := 0.0
	for _, prop := range rule.Props {
		total += prop.Size
	}
	for _, effect := range rule.Effects {
		total += effect.Percent
	}
	return total > 0
}

func readStatText(rule *combat.BuffRule, text string) {
	if m := bothHurt.FindStringSubmatch(text); m != nil {
		rule.Props = append(rule.Props, combat.BuffProp{Prop: stats.PropPhysAtk, Size: number(m[1])}, combat.BuffProp{Prop: stats.PropMagAtk, Size: number(m[1])})
		rule.Add(combat.EffectCutDamage, -number(m[1]))
		return
	}
	if m := moreHurt.FindStringSubmatch(text); m != nil {
		rule.Add(combat.EffectCutDamage, -number(m[1]))
		return
	}
	if m := lessTaken.FindStringSubmatch(text); m != nil {
		rule.Add(combat.EffectCutDamage, number(m[1]))
		return
	}
	if m := lessHealing.FindStringSubmatch(text); m != nil {
		rule.Add(combat.EffectHealReceived, -number(m[1]))
		return
	}
	for _, m := range nameFirst.FindAllStringSubmatch(text, -1) {
		addNamed(rule, m[1], m[2], m[3], false)
	}
	if len(rule.Props) > 0 {
		return
	}
	for _, m := range changeWords.FindAllStringSubmatch(text, -1) {
		addNamed(rule, m[4], m[1], m[2], m[3] == "điểm")
	}
}

func addNamed(rule *combat.BuffRule, name, direction, size string, flat bool) {
	value := number(size)
	if direction == "giảm" || direction == "-" {
		value = -value
	}
	for _, part := range strings.Split(name, ",") {
		found := propsNamed(part)
		if len(found) == 0 {
			continue
		}
		for _, prop := range found {
			rule.Props = append(rule.Props, combat.BuffProp{Prop: prop, Size: value, Flat: flat})
		}
	}
}

func propsNamed(name string) []stats.PropID {
	for _, word := range statWords {
		if strings.Contains(name, word.words) {
			return word.props
		}
	}
	return nil
}
