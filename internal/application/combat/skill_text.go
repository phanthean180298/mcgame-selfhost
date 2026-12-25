// Reads what an active skill does from its description. The original tables keep the size
// of a hit only in that text: exp_skill is the experience needed to learn the skill and
// dex_skill is unused. Every percent in the text is judged by the words around it.
// A "cực lớn" blow with a limit in percent of HP is made to reach that limit. This is our own reading:
// a fight filmed on the original server in 2019 shows about 2.4 million a target, but not the rule
// behind it (docs/memory/boss-skills.md). hugeRate only has to be large.
package combat

import (
	"regexp"
	"strconv"
	"strings"

	"mcgame-server/internal/domain/combat"
)

const (
	percentBase    = 100
	allOfIt        = 100
	contextLetters = 60
	hugeRate       = 100
)

var (
	textSpaces   = regexp.MustCompile(`\s+`)
	textPercent  = regexp.MustCompile(`(\d+(?:[.,]\d+)?)\s*%?\s*(?:-|~|đến)\s*(\d+(?:[.,]\d+)?)\s*%|(\d+(?:[.,]\d+)?)\s*%`)
	textTimes    = regexp.MustCompile(`gây (0\.\d+) sát thương|(\d+(?:\.\d+)?)倍|(?:bằng|gây|tạo thành|tạo)\s+(\d+(?:[.,]\d+)?)\s+lần\s+(?:lực\s+)?(?:công kích|tấn công|sát thương|công)|mục tiêu\s*[x×]\s*(\d+(?:[.,]\d+)?)|[x×]\s*(\d+(?:[.,]\d+)?)\s*(?:lần|sát thương|$)`)
	textClause   = regexp.MustCompile(`[.;，；。]\s|,\s|\s(?:đồng thời|và có|sau đó|có|khiến)\s`)
	chanceAfter  = regexp.MustCompile(`^(?:là\s+)?(?:tỉ lệ|tỷ lệ|tỉ lê|xác suất|xác xuất|cơ hội|khả năng|hoá|tất sát|kích|gây|làm|khiến|tử|đánh|bị)`)
	chanceBefore = regexp.MustCompile(`(?:tỉ lệ|tỷ lệ|xác suất|xác xuất|cơ hội)(?:\s+(?:là|nhất định))?$`)
	manaAfter    = regexp.MustCompile(`^(?:của\s+)?(?:tổng |số |lượng |điểm |giới hạn |tối đa )*(?:mp|ma pháp$|ma pháp (?:thành|của|hiện|tối)|pháp lực)`)
	lifeAfter    = regexp.MustCompile(`^(?:sát thương\s+)?(?:của\s+)?(?:tổng |số |lượng |điểm |giới hạn |tối đa |lượng máu|máu|toàn bộ )*(?:hp|máu|sinh mệnh|sinh lực)`)
	currentLife  = regexp.MustCompile(`^.{0,30}(?:hiện tại|hiện có|đang có|còn lại)`)
	defenceAfter = regexp.MustCompile(`^(?:điểm |lực )?phòng ngự (?:ma pháp |vật lý )?của mục tiêu`)
	hurtAfter    = regexp.MustCompile(`^(?:tổng |lượng |lực |điểm |của )*(?:sát thương|sáy thương|sát thuơng|thương tổn|tổn thương|tấn công|công kích|công lực|công vật lý|công ma pháp|công vl|công mp|pháp công|ma pháp|vật lý|vl|pháp thuật|stmp|stvl|damage|(?:的)?(?:物理|魔法|法术)|cho (?:mỗi )?mục tiêu)`)
	healAfter    = regexp.MustCompile(`^(?:lực |lượng )?(?:trị liệu|hồi phục|phục hồi)`)
	raiseBefore  = regexp.MustCompile(`(?:tăng|giảm|miễn|hiệu quả|phản xạ|phản hồi|phản kích|chuyển|hấp thu|hút|hồi phục|phục hồi|khôi phục|tối đa|dưới|trên|còn|mỗi lượt|thấp hơn|cao hơn)(?:\s+\S+){0,5}$`)
	healBefore   = regexp.MustCompile(`(?:hồi phục|phục hồi|khôi phục|hồi|tăng|cứu|sống lại|hồi sinh)(?:\s+\S+){0,8}$`)
	drainBefore  = regexp.MustCompile(`(?:hấp thu|hút|lấy|giảm|đốt|mất|cướp|tiêu hao|trừ)(?:\s+\S+){0,5}$`)
	stealBefore  = regexp.MustCompile(`(?:hấp thu|hút|lấy|cướp)(?:\s+\S+){0,4}$`)
	costBefore   = regexp.MustCompile(`(?:hi sinh|hy sinh|tiêu hao|tổn hao|đốt)(?:\s+\S+){0,4}$`)
	stealNear    = regexp.MustCompile(`(?:hút|hấp thu|chuyển)(?:\s+\S+){0,2}$`)
	restWords    = regexp.MustCompile(`(?:nghỉ ngơi|mất) (?:trong )?(\d+) lượt`)
	capWords     = regexp.MustCompile(`(?:tối đa|lớn nhất|không được lớn hơn)[^.%]{0,12}?x?(\d+(?:[.,]\d+)?)(?: lần)?(?:\s*(?:lần|lực))*\s*(?:sức |lực )?(?:tấn công|công|\.|$)`)
	flatHurt     = regexp.MustCompile(`(?:^|[^\d.,])(\d+)\s*(?:điểm\s*)?sát thương`)
	flatHeal     = regexp.MustCompile(`(\d{3,})\s*\+\s*\d+\s*%`)
	ownOdds      = regexp.MustCompile(`(\d+)% (?:xác suất|tỉ lệ|tỷ lệ) gây thêm sát thương`)
	killMoment   = regexp.MustCompile(`gần chết|tử vong|tiêu diệt|hạ gục`)
	notFull      = regexp.MustCompile(`giới hạn|tổng|tối đa`)
	mendsPower   = regexp.MustCompile(`linh vũ tộc|cho bản thân hoặc|đồng đội hoặc bản thân|lượng hồi|sức phục hồi`)
	strikeBefore = regexp.MustCompile(`(?:gây|gấy|tạo)(?:\s+\S+){0,4}$`)
	strikeNamed  = regexp.MustCompile(`(?:gây|tạo)[^.%]{0,20}sát thương(?: vật lý| ma pháp| pháp thuật)?(?: là)?$`)
	selfWords    = regexp.MustCompile(`bản thân|tự hồi|tự thân|chuyển (?:hóa |hoá )?thành hp|chuyển thành (?:hp|sinh)`)
	eachRound    = regexp.MustCompile(`mỗi (?:lượt|hiệp)|sau mỗi|liên tục`)
	conditional  = regexp.MustCompile(`(?:khi|nếu|phải có)[^.]{0,30}$`)
	selfStun     = regexp.MustCompile(`(?:sau đó|bản thân|tự thân)[^.]{0,25}(?:tê liệt|hôn mê|choáng)[^.]{0,20}?(\d+)\s*(?:lượt|hiệp)`)
	sacrifice    = regexp.MustCompile(`(?:hi sinh|hy sinh) (?:bản thân|tính mạng|thân mình)|đồng quy vu tận|tự sát`)
	killWords    = regexp.MustCompile(`tất sát|tiêu diệt đối phương trong 1 chiêu|đánh chết|chí mạng|tiêu diệt ngay|tử vong ngay|giết chết`)
	spWords      = regexp.MustCompile(`(giảm|hút|mất|đốt|hồi phục|khôi phục|phục hồi|tăng|trừ|hấp thu)[^.,]{0,25}?(\d+)\s*(?:điểm\s*)?sp`)
	allLife      = regexp.MustCompile(`(?:toàn bộ|tất cả) (?:hp|sinh mệnh|sinh lực)`)
	allMana      = regexp.MustCompile(`(?:toàn bộ|tất cả|đầy) (?:mp|ma pháp)`)
	cleanseWords = regexp.MustCompile(`(?:(\d+)% )?(?:tỉ lệ |tỷ lệ |xác suất )?(?:giải trừ|xóa bỏ|xoá bỏ|xóa|nuốt chửng|thanh trừ)[^.]{0,15}?(\d+|tất cả|toàn bộ)?[^.]{0,15}?(?:trạng thái|debuff)`)
	stateCost    = regexp.MustCompile(`(?:tiêu hao|giảm) (\d+)% (?:điểm |giới hạn )?((?:mp và hp|hp|mp)) để`)
	executeWords = regexp.MustCompile(`chí mạng đối với mục tiêu có lượng hp nhỏ hơn (\d+)%`)
	floorLife    = regexp.MustCompile(`không đủ (\d+) thì sẽ bị trừ (\d+)`)
	gapWords     = regexp.MustCompile(`không phòng ngự hoặc không (?:có debuff|bị khống chế),? (?:thì )?kỹ năng`)
	bossWords    = regexp.MustCompile(`hiệu quả giảm[^.]{0,20}boss`)
)

func number(text string) float64 {
	value, _ := strconv.ParseFloat(strings.ReplaceAll(text, ",", "."), 64)
	return value
}

func tidyText(text string) string {
	return strings.TrimSpace(strings.ToLower(textSpaces.ReplaceAllString(strings.ReplaceAll(text, `\n`, " "), " ")))
}

type percentInText struct {
	low, high     float64
	before, after string
	whole         string
}

func percentsOf(text string) []percentInText {
	found := []percentInText{}
	for _, at := range textPercent.FindAllStringSubmatchIndex(text, -1) {
		p := percentInText{whole: text}
		if at[2] >= 0 {
			p.low, p.high = number(text[at[2]:at[3]]), number(text[at[4]:at[5]])
		} else {
			p.low = number(text[at[6]:at[7]])
			p.high = p.low
		}
		p.before, p.after = lastClause(text[:at[0]]), strings.TrimSpace(text[at[1]:])
		found = append(found, p)
	}
	return found
}

func lastClause(text string) string {
	cuts := textClause.FindAllStringIndex(text, -1)
	if len(cuts) > 0 {
		text = text[cuts[len(cuts)-1][0]:]
	}
	text = text[strings.LastIndex(text, "%")+1:]
	letters := []rune(strings.Trim(text, " .,;，"))
	return string(letters[max(0, len(letters)-contextLetters):])
}

func firstLetters(text string, count int) string {
	letters := []rune(text)
	return string(letters[:min(count, len(letters))])
}

func lastLetters(text string, count int) string {
	letters := []rune(text)
	return string(letters[max(0, len(letters)-count):])
}

func onlyState(rule combat.SkillRule, text string) combat.SkillRule {
	if rule.MaxRate == 0 {
		rule.TargetMaxHP, rule.TargetMaxHPLow, rule.TargetHP, rule.OwnHP, rule.LifeSteal, rule.DrainMP = 0, 0, 0, 0, 0, 0
	}
	if !strings.Contains(text, "phục") {
		rule.SelfHeal = 0
	}
	if m := stateCost.FindStringSubmatch(text); m != nil {
		size := number(m[1])
		if strings.Contains(m[2], "hp") {
			rule.CostHP = size
		}
		if strings.Contains(m[2], "mp") {
			rule.CostMP = size
		}
	}
	return rule
}

func parseSkillText(kind int, description string) combat.SkillRule {
	text := tidyText(description)
	rule := combat.SkillRule{BossWeaker: bossWords.MatchString(text), NeedsGap: gapWords.MatchString(text)}
	heals := kind == gamedataTypeMagicHeal || kind == gamedataTypeFuncRecover
	for _, p := range percentsOf(text) {
		if heals {
			readHealPercent(&rule, p)
		} else {
			readAttackPercent(&rule, p)
		}
	}
	if !heals && rule.MaxRate == 0 && kind != gamedataTypeStateAdd {
		if m := textTimes.FindStringSubmatch(text); m != nil {
			rule.MinRate = number(m[1] + m[2] + m[3] + m[4] + m[5])
			rule.MaxRate = rule.MinRate
		}
	}
	readWords(&rule, text, heals)
	if kind == gamedataTypeStateAdd {
		return onlyState(rule, text)
	}
	return rule
}

func readWords(rule *combat.SkillRule, text string, heals bool) {
	if m := selfStun.FindStringSubmatch(text); m != nil {
		rule.SelfStun = int(number(m[1]))
	}
	if m := restWords.FindStringSubmatch(text); m != nil && !heals {
		rule.SelfStun = int(number(m[1]))
	}
	if m := capWords.FindStringSubmatch(text); m != nil && !heals && kindHurts(*rule) {
		rule.AttackCap = number(m[1])
		if rule.TargetMaxHP == 0 && rule.TargetHP == 0 && rule.OwnHP == 0 {
			rule.TargetMaxHP, rule.MinRate, rule.MaxRate = rule.MaxRate*percentBase, 0, 0
		}
	}
	if m := ownOdds.FindStringSubmatch(text); m != nil {
		rule.OwnHPOdds = number(m[1])
	}
	if m := executeWords.FindStringSubmatch(text); m != nil {
		rule.ExecuteBelow = number(m[1])
	}
	if strings.Contains(text, "ngoài sát thương cơ bản") {
		rule.MinRate, rule.MaxRate = 1, 1
	}
	if m := flatHurt.FindStringSubmatch(text); m != nil && rule.MaxRate == 0 && !heals {
		rule.Flat = int(number(m[1]))
	}
	if m := flatHeal.FindStringSubmatch(text); m != nil && heals {
		rule.Flat = int(number(m[1]))
	}
	rule.Sacrifice = sacrifice.MatchString(text) && !heals
	if m := spWords.FindStringSubmatch(text); m != nil && !eachRound.MatchString(text) {
		if healBefore.MatchString(m[1]) {
			rule.HealSP = int(number(m[2]))
		} else {
			rule.DrainSP = int(number(m[2]))
		}
	}
	if m := cleanseWords.FindStringSubmatch(text); m != nil && !eachRound.MatchString(text) {
		rule.Cleanse, rule.CleanseOdd = 1, percentBase
		if m[1] != "" {
			rule.CleanseOdd = number(m[1])
		}
		if m[2] != "" {
			rule.Cleanse = int(number(m[2]))
			if rule.Cleanse == 0 {
				rule.Cleanse = allOfIt
			}
		}
	}
	if m := floorLife.FindStringSubmatch(text); m != nil {
		rule.MinDamage = int(number(m[2]))
	}
	if heals {
		life := strings.NewReplacer("hồi sinh mệnh", "", "hồi sinh lực", "").Replace(text)
		rule.Revive = strings.Contains(life, "hồi sinh") || strings.Contains(life, "tử vong")
		if rule.HealHP == 0 && allLife.MatchString(text) {
			rule.HealHP = allOfIt
		}
		if rule.HealMP == 0 && allMana.MatchString(text) {
			rule.HealMP = allOfIt
		}
	}
}

func kindHurts(rule combat.SkillRule) bool {
	return rule.MaxRate > 0 || rule.TargetMaxHP > 0 || rule.TargetHP > 0 || rule.OwnHP > 0
}

func readHealPercent(rule *combat.SkillRule, p percentInText) {
	switch {
	case eachRound.MatchString(p.before), chanceAfter.MatchString(p.after), chanceBefore.MatchString(p.before):
	case conditional.MatchString(p.before), strings.Contains(p.before, "lượt tiếp"), strings.HasSuffix(p.before, "giảm"):
	case healAfter.MatchString(p.after):
		rule.HealPower = max(rule.HealPower, p.high)
	case hurtAfter.MatchString(p.after) && !manaAfter.MatchString(p.after):
	case manaAfter.MatchString(p.after) && (strings.Contains(p.before, "lượng hồi phục") || strings.Contains(p.before, "chuyển")):
		rule.HealFromMP = p.high
	case costBefore.MatchString(p.before) && lifeAfter.MatchString(p.after):
		rule.CostHP = p.high
	case manaAfter.MatchString(p.after):
		rule.HealMP = max(rule.HealMP, p.high)
	case lifeAfter.MatchString(p.after), healBefore.MatchString(p.before):
		full := notFull.MatchString(firstLetters(p.after, 12))
		if !full && (p.high > allOfIt || mendsPower.MatchString(p.whole)) {
			rule.HealPower = max(rule.HealPower, p.high)
			return
		}
		rule.HealHP = max(rule.HealHP, p.high)
		if strings.Contains(p.after, "hp và mp") {
			rule.HealMP = p.high
		}
	}
}

func readAttackPercent(rule *combat.SkillRule, p percentInText) {
	switch {
	case killWords.MatchString(p.after) && len([]rune(p.after)) < contextLetters && (chanceAfter.MatchString(p.after) || strings.HasPrefix(p.after, "tạo")):
		rule.KillChance = p.high
	case eachRound.MatchString(p.before), chanceBefore.MatchString(p.before), conditional.MatchString(p.before):
	case strings.Contains(p.before, "không vượt quá") && lifeAfter.MatchString(p.after):
		rule.LifeCap = p.high
	case strings.Contains(p.before, "không vượt quá"), eachRound.MatchString(firstLetters(p.after, 30)) && !hurtAfter.MatchString(p.after):
	case chanceAfter.MatchString(p.after):
	case defenceAfter.MatchString(p.after):
		if !raiseBefore.MatchString(p.before) {
			rule.TargetDefence = p.high
		}
	case manaAfter.MatchString(p.after):
		if costBefore.MatchString(p.before) && !strings.Contains(p.after, "mục tiêu") {
			rule.CostMP = p.high
		} else if drainBefore.MatchString(p.before) {
			rule.DrainMP = p.high
		}
	case lifeAfter.MatchString(p.after):
		readLifePercent(rule, p)
	case hurtAfter.MatchString(p.after):
		if stealNear.MatchString(p.before) {
			rule.LifeSteal = p.high
			return
		}
		if rule.MaxRate > 0 || (raiseBefore.MatchString(p.before) && !strikeBefore.MatchString(p.before)) {
			return
		}
		setRate(rule, p)
	case strikeNamed.MatchString(p.before) && rule.MaxRate == 0:
		setRate(rule, p)
	}
}

func setRate(rule *combat.SkillRule, p percentInText) {
	rule.MinRate, rule.MaxRate = p.low/percentBase, p.high/percentBase
	if p.high < 1 {
		rule.MinRate, rule.MaxRate = p.low, p.high
	}
}

func readLifePercent(rule *combat.SkillRule, p percentInText) {
	current := currentLife.MatchString(p.after)
	self := selfWords.MatchString(p.before) || strings.HasPrefix(strings.TrimPrefix(p.after, "hp "), "bản thân")
	switch {
	case strings.HasSuffix(p.before, "hấp thu") && strings.Contains(p.whole, "stvl"):
		rule.LifeSteal = p.high
		return
	case costBefore.MatchString(p.before) && !strings.Contains(p.before, "mất"):
		rule.CostHP = p.high
	case healBefore.MatchString(p.before):
		rule.SelfHeal = p.high
		rule.HealOnKill = killMoment.MatchString(lastLetters(p.whole[:strings.Index(p.whole, p.after)], 70))
		rule.HealLost = strings.Contains(firstLetters(p.after, 14), "đã mất")
	case strings.Contains(p.before, "dùng"), strings.Contains(p.after, "của pet để"):
		rule.CostHP = p.high
	case self && !strings.Contains(p.before, "mất"):
		rule.OwnHP = p.high
	case strings.Contains(p.before, "tối đa"):
		rule.LifeCap = p.high
		if strings.Contains(p.before, "cực lớn") && rule.MaxRate == 0 {
			rule.MinRate, rule.MaxRate = hugeRate, hugeRate
		}
	case current:
		rule.TargetHP = p.high
	default:
		rule.TargetMaxHP = p.high
		rule.TargetMaxHPLow = p.low
	}
	if stealBefore.MatchString(p.before) && !healBefore.MatchString(p.before) {
		rule.LifeSteal = allOfIt
	}
}
