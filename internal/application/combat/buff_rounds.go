// The part of a buff text that speaks of every round: damage, bleeding mana, recovery,
// and the odds of a state that rides on the attacks of its holder.
package combat

import (
	"regexp"
	"strings"

	"mcgame-server/internal/domain/combat"
)

var (
	roundWords    = regexp.MustCompile(`mỗi lượt|sau mỗi|mỗi hiệp|liên tục|duy trì giảm|trong \d+ lượt|giới hạn hp (?:của )?mục tiêu`)
	dotSpell      = regexp.MustCompile(`(?:(\d+(?:[.,]\d+)?)\s*(?:lần|x)?\s*(?:sát thương ma pháp|tấn công ma pháp|công mp|x công mp))|bằng công mp`)
	dotSpirit     = regexp.MustCompile(`(\d+)% điểm (?:thần|tinh thần)`)
	dotGrowing    = regexp.MustCompile(`mỗi lượt tăng (\d+)% sát thương trúng độc`)
	dotFlat       = regexp.MustCompile(`giảm (\d+) (?:điểm )?hp`)
	dotCap        = regexp.MustCompile(`tối đa bằng (?:x(\d+) công vl|công vl x(\d+))`)
	dotLife       = regexp.MustCompile(`(\d+(?:[.,]\d+)?)\s*%\s*(?:lượng |giới hạn |tối đa )*(?:hp|máu)`)
	dotMana       = regexp.MustCompile(`(\d+(?:[.,]\d+)?)\s*%\s*(?:lượng |giới hạn )*mp`)
	regenLife     = regexp.MustCompile(`(\d+(?:[.,]\d+)?)\s*% (?:giới hạn )?hp|bằng (\d+)% giới hạn hp`)
	regenMana     = regexp.MustCompile(`(\d+(?:[.,]\d+)?)\s*% (?:giới hạn )?mp`)
	regenFlat     = regexp.MustCompile(`(\d+)\s*(?:điểm )?hp`)
	regenSpirit   = regexp.MustCompile(`(\d+)\s*(?:điểm )?sp`)
	regenPower    = regexp.MustCompile(`trị liệu (\d+)%`)
	turnsToLife   = regexp.MustCompile(`(\d+)% (sát thương|lực tấn công) chuyển`)
	cleansesRound = regexp.MustCompile(`(\d+)% tỉ lệ giải trừ (\d+)`)
	procWords     = regexp.MustCompile(`có (\d+)%`)
	procSize      = regexp.MustCompile(`giảm (\d+)% (phòng ngự|mp)|tăng (\d+)% sát thương`)
)

func readDamagePerRound(rule *combat.BuffRule, text string) {
	if !roundWords.MatchString(text) && !strings.Contains(text, "mất") && !dotSpell.MatchString(text) {
		return
	}
	if m := dotMana.FindStringSubmatch(text); m != nil && roundWords.MatchString(text) {
		rule.DotMana = number(m[1])
		return
	}
	if m := dotGrowing.FindStringSubmatch(text); m != nil {
		rule.DotOfHit = number(m[1])
		return
	}
	if m := dotCap.FindStringSubmatch(text); m != nil {
		rule.DotCap = number(m[1] + m[2])
	}
	if m := dotSpirit.FindStringSubmatch(text); m != nil {
		rule.DotSpell = number(m[1]) / percentBase
		return
	}
	part := text
	if at := roundWords.FindStringIndex(text); at != nil && dotLife.MatchString(text[at[0]:]) {
		part = text[at[0]:]
	}
	if m := dotLife.FindStringSubmatchIndex(part); m != nil && roundWords.MatchString(text) {
		size := number(part[m[2]:m[3]])
		if currentLife.MatchString(part[m[1]:]) {
			rule.DotHP = size
		} else {
			rule.DotMaxHP = size
		}
		return
	}
	if m := dotFlat.FindStringSubmatch(text); m != nil {
		rule.DotFlat = int(number(m[1]))
		return
	}
	if m := dotSpell.FindStringSubmatch(text); m != nil && roundWords.MatchString(text) {
		rule.DotSpell = 1
		if m[1] != "" {
			rule.DotSpell = number(m[1])
		}
	}
}

func readRecovery(rule *combat.BuffRule, text string) {
	readStatText(rule, strings.Split(text, "mỗi lượt")[0])
	switch {
	case turnsToLife.MatchString(text):
		m := turnsToLife.FindStringSubmatch(text)
		effect := combat.EffectLifeSteal
		if m[2] == "lực tấn công" {
			effect = combat.EffectHealFromAttack
		}
		rule.Add(effect, number(m[1]))
	case cleansesRound.MatchString(text):
		m := cleansesRound.FindStringSubmatch(text)
		rule.Effects = append(rule.Effects, combat.RoundBuff{Effect: combat.EffectCleanse, Percent: number(m[2]), Chance: number(m[1])})
	case regenPower.MatchString(text):
		rule.Add(combat.EffectRegenHealing, number(regenPower.FindStringSubmatch(text)[1]))
	case regenLife.MatchString(text):
		m := regenLife.FindStringSubmatch(text)
		rule.Add(combat.EffectRegenHP, number(m[1]+m[2]))
	case regenMana.MatchString(text):
		rule.Add(combat.EffectRegenMP, number(regenMana.FindStringSubmatch(text)[1]))
	case regenSpirit.MatchString(text):
		rule.Add(combat.EffectRegenSP, number(regenSpirit.FindStringSubmatch(text)[1]))
	case regenFlat.MatchString(text):
		rule.Add(combat.EffectRegenFlat, number(regenFlat.FindStringSubmatch(text)[1]))
	}
}

func readProc(rule *combat.BuffRule, text string) {
	odds := procWords.FindStringSubmatch(text)
	if odds == nil {
		return
	}
	buff := combat.RoundBuff{Chance: number(odds[1]), Rounds: 2}
	size := procSize.FindStringSubmatch(text)
	switch {
	case strings.Contains(text, "không thể thi triển"):
		buff.Effect, buff.Percent = combat.EffectSilence, 1
		buff.Shown = combat.ShownSilence
	case size == nil:
		return
	case size[2] == "mp":
		buff.Effect, buff.Percent = combat.EffectBurnMana, number(size[1])
		buff.Shown = combat.ShownBurnMana
	case size[2] == "phòng ngự":
		buff.Effect, buff.Percent = combat.EffectBreakDefence, number(size[1])
		buff.Shown = combat.ShownBreakDefence
	default:
		buff.Effect, buff.Percent = combat.EffectPoison, number(size[3])
		buff.Shown = combat.ShownPoison
	}
	rule.Effects = append(rule.Effects, buff)
}
