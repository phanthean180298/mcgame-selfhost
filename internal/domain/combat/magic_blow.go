// What sets magic apart from a blow of the body. The official guide of the original says that dodging avoids physical
// attacks and that a chain follows a physical attack (http://mc.funmily.com/03guide/index_08-04.shtml). Two late magic
// skills, 60711 and 71051, name the chain in their own text, so a magic skill chains when its text says so.
// The magic that strikes back keeps its chain, as the owner remembers it.
package combat

import (
	"strings"

	"mcgame-server/internal/domain/skill"
)

const chainWord = "liên kích"

func isMagic(sk *skill.SkillTemplate) bool {
	return sk != nil && sk.SkillType == skill.SkillTypeMagic
}

func chains(sk *skill.SkillTemplate) bool {
	return !isMagic(sk) || strings.Contains(strings.ToLower(sk.Description), chainWord)
}
