// States that the buff table names by words alone: guarding an ally, sharing pain between master and pet, cheaper magic
// weapon skills, a bad state less each round, damage that follows the blow, and limits (number of blows, no bosses).
// Three striking skills (5505, 5519, 5520 and their levels) repeat the cleansing text of other skills: not followed there.
package combat

import (
	"regexp"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/domain/stats"
	"mcgame-server/internal/gamedata/models"
)

var (
	guardLoses   = regexp.MustCompile(`giảm (\d+)% phòng ngự vật lý|phòng ngự bản thân giảm (\d+)%`)
	guardCuts    = regexp.MustCompile(`gia tăng (\d+)% giảm sát thương vật lý`)
	guardCounter = regexp.MustCompile(`(\d+)% (?:tỉ lệ )?phản kích|phản kích tăng (\d+)%`)
	sharesPain   = regexp.MustCompile(`(\d+)% sát thương sẽ chuyển cho pet`)
	cheapSpirit  = regexp.MustCompile(`lượng sp tiêu hao giảm (\d+)%`)
	cleansesSelf = regexp.MustCompile(`mỗi lượt tự động giải trừ (\d+) trạng thái[^%]*thành công (\d+)%`)
	dotOfHit     = regexp.MustCompile(`gây ra (\d+)% tổng sát thương gần nhất`)
	hitLimit     = regexp.MustCompile(`bị tấn công (\d+) lần sẽ mất`)
	notOnBosses  = regexp.MustCompile(`(?:vô hiệu|không có tác dụng) với boss`)
)

func addStateExtras(rule *combat.BuffRule, skill *models.SkillTemplate, text, skillText string) {
	if int(skill.Type) == gamedataTypeDefender {
		readGuard(rule, skillText)
	}
	if m := sharesPain.FindStringSubmatch(text); m != nil {
		rule.Good = true
		rule.Add(combat.EffectSharePain, number(m[1]))
	}
	if m := cheapSpirit.FindStringSubmatch(text); m != nil {
		rule.Good = true
		rule.Add(combat.EffectCheapSpirit, number(m[1]))
	}
	if m := cleansesSelf.FindStringSubmatch(skillText); m != nil && isSupportKind(int(skill.Type)) {
		rule.Good = true
		rule.Effects = append(rule.Effects, combat.RoundBuff{Effect: combat.EffectCleanse, Percent: number(m[1]), Chance: number(m[2])})
	}
	if m := dotOfHit.FindStringSubmatch(text); m != nil {
		rule.DotOfHit = number(m[1])
	}
	if m := hitLimit.FindStringSubmatch(skillText); m != nil {
		rule.MaxHits = int(number(m[1]))
	}
	rule.NoBoss = rule.NoRising || notOnBosses.MatchString(skillText)
}

func readGuard(rule *combat.BuffRule, text string) {
	rule.Guard, rule.Good, rule.Rate, rule.Rounds = true, true, percentBase, 1
	if m := guardLoses.FindStringSubmatch(text); m != nil {
		rule.Props = append(rule.Props, combat.BuffProp{Prop: stats.PropPhysDef, Size: -number(m[1] + m[2])})
	}
	if m := guardCuts.FindStringSubmatch(text); m != nil {
		rule.Props = append(rule.Props, combat.BuffProp{Prop: stats.PropPhysDmgCut, Size: number(m[1])})
	}
	if m := guardCounter.FindStringSubmatch(text); m != nil {
		rule.Props = append(rule.Props, combat.BuffProp{Prop: stats.PropCounter, Size: number(m[1] + m[2])})
	}
}
