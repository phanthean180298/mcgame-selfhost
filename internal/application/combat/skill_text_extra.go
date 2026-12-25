// Rules of a skill text that stand beside its main size: "N times" sizes, odds with another result when they fail,
// sizes that follow the caster's HP, blows that also change accuracy, taken mana and the HP a skill asks for.
// "Tăng N lần" is read as N times, like the neighbouring forms of the same skills that say "gây ra N lần".
// Khinh Nhu Chi Âm takes a share of the target's MP and a share of the caster's MP: read as the sum of both.
package combat

import (
	"regexp"
	"strings"

	"mcgame-server/internal/domain/combat"
	gamedatamodels "mcgame-server/internal/gamedata/models"
)

const ownPetTarget = 3

var (
	timesHurt    = regexp.MustCompile(`(?:sát thương tăng|gây ra) (\d+(?:\.\d+)?) lần(?:$| (?:tổn thương|sát thương|stvl|stmp))|tăng (\d+(?:\.\d+)?) lần sát thương`)
	timesHeal    = regexp.MustCompile(`hồi phục tăng (\d+(?:\.\d+)?) lần`)
	lifeOrElse   = regexp.MustCompile(`xác suất (\d+)% làm cho mục tiêu mất (\d+)% hp\. nếu không chỉ mất (\d+)% hp`)
	hitOdds      = regexp.MustCompile(`(?:^|có xác suất )(\d+)% tạo ra \d+% (?:sát thương|stmp)`)
	missMana     = regexp.MustCompile(`ngược lại sẽ hồi (\d+)% mp cho mục tiêu`)
	rateAtLife   = regexp.MustCompile(`khi hp còn (\d+)% sẽ tạo thành (\d+)%`)
	rateUsual    = regexp.MustCompile(`trường hợp khác sẽ tạo thành (\d+)%`)
	aimAndPierce = regexp.MustCompile(`giảm (\d+) điểm chính xác, tăng (\d+) tỉ lệ khiến đối phương bỏ qua phòng ngự`)
	agilityHurt  = regexp.MustCompile(`(\d+(?:\.\d+)?) ?x điểm nhanh nhẹn`)
	overkill     = regexp.MustCompile(`sát thương lớn hơn lượng hp của đối phương, chỉ gây được (\d+)%`)
	needsLife    = regexp.MustCompile(`lượng hp (?:lớn )*(?:trên|hơn) (\d+)% khi sử dụng`)
	takesMana    = regexp.MustCompile(`từ (\d+)% điểm hiện tại của mục tiêu và (\d+)% điểm hiện tại của bản thân.*ít nhất (\d+)% năng lượng hiện tại`)
	cleanseOdds  = regexp.MustCompile(`(\d+)% giải trừ 1 buff, (\d+)% giải trừ 2 buff`)
)

func addTextExtras(rule *combat.SkillRule, tpl *gamedatamodels.SkillTemplate) {
	text := tidyText(tpl.Description)
	readTimes(rule, text)
	readOdds(rule, text)
	readByLife(rule, text)
	if m := aimAndPierce.FindStringSubmatch(text); m != nil {
		rule.Aim, rule.Pierce = -int(number(m[1])), number(m[2])
	}
	if m := agilityHurt.FindStringSubmatch(text); m != nil {
		rule.AgilityHurt = number(m[1])
	}
	if m := overkill.FindStringSubmatch(text); m != nil {
		rule.OverkillShare = number(m[1])
	}
	if m := takesMana.FindStringSubmatch(text); m != nil {
		rule.ManaNow, rule.ManaOwn, rule.ManaLeft = number(m[1]), number(m[2]), number(m[3])
	}
	if m := cleanseOdds.FindStringSubmatch(text); m != nil {
		rule.Cleanse, rule.CleanseOdd, rule.CleanseTwo = 1, number(m[1]), number(m[2])
	}
	if helpsOwnPet(tpl) {
		rule.TargetCostHP, rule.CostHP = rule.CostHP, 0
	}
}

func readTimes(rule *combat.SkillRule, text string) {
	if m := timesHeal.FindStringSubmatch(text); m != nil {
		rule.HealPower = number(m[1]) * percentBase
		return
	}
	if m := timesHurt.FindStringSubmatch(text); m != nil && !rule.Hurts() && !eachRound.MatchString(text) {
		rule.MinRate = number(m[1] + m[2])
		rule.MaxRate = rule.MinRate
	}
}

func readOdds(rule *combat.SkillRule, text string) {
	if m := lifeOrElse.FindStringSubmatch(text); m != nil {
		rule.LifeOdds, rule.LifeElse = number(m[1]), number(m[3])
		rule.TargetMaxHP, rule.TargetMaxHPLow = number(m[2]), number(m[2])
	}
	if m := hitOdds.FindStringSubmatch(text); m != nil {
		rule.HitOdds = number(m[1])
		if back := missMana.FindStringSubmatch(text); back != nil {
			rule.MissHealMP = number(back[1])
		}
	}
}

func readByLife(rule *combat.SkillRule, text string) {
	usual := rateUsual.FindStringSubmatch(text)
	if usual == nil {
		return
	}
	for i, m := range rateAtLife.FindAllStringSubmatch(text, len(rule.LowLife)) {
		rule.LowLife[i] = combat.LifeRate{Below: number(m[1]), Rate: number(m[2]) / percentBase}
	}
	rule.MinRate = number(usual[1]) / percentBase
	rule.MaxRate = rule.MinRate
}

func neededLife(description string) float64 {
	if m := needsLife.FindStringSubmatch(tidyText(description)); m != nil {
		return number(m[1])
	}
	return 0
}

func helpsOwnPet(tpl *gamedatamodels.SkillTemplate) bool {
	return int(tpl.Type) == gamedataTypeFuncHurt && int(tpl.TargetType) == ownPetTarget && strings.Contains(tidyText(tpl.Description), "pet")
}
