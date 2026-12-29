// Open-sourced by BaoLT

// Awakened skills. Once a talent is learned the client shows, and sends in battle, the
// awakened version of the skill (ex_sid1..3 of the learned row, by talent level). The
// player still only owns the plain skill, so the sent id is traced back to it. A plain
// id sent for an awakened skill is raised to the awakened version too.
// As in the original, a learned skill may also be used at any level below the learned one: every
// level is a row of its own with the same code name, its own cost and, for some, its own element.
package combat

import (
	"context"

	"mcgame-server/internal/gamedata/models"
)

type awakenedTalents interface {
	TalentLevel(ctx context.Context, charID int64, codeName string) int
}

func (h *Handler) SetAwakenedTalents(talents awakenedTalents) {
	h.talents = talents
}

func awakenedSkillID(template *models.SkillTemplate, talentLevel int) int {
	switch talentLevel {
	case 1:
		return int(template.ExSid1)
	case 2:
		return int(template.ExSid2)
	case 3:
		return int(template.ExSid3)
	}
	return 0
}

func isAwakenedForm(template *models.SkillTemplate, skillID int) bool {
	return int(template.ExSid1) == skillID || int(template.ExSid2) == skillID || int(template.ExSid3) == skillID
}

func isLowerLevel(asked, learned *models.SkillTemplate) bool {
	return asked != nil && asked.CodeName != "" && asked.CodeName == learned.CodeName && asked.Level > 0 && asked.Level < learned.Level
}

func (h *Handler) awakened(ctx context.Context, characterID int64, skillID int) int {
	if h.talents == nil || h.gameData == nil {
		return 0
	}
	template := h.gameData.GetSkill(skillID)
	if template == nil || template.ExSid1 <= 0 {
		return 0
	}
	id := awakenedSkillID(template, h.talents.TalentLevel(ctx, characterID, template.CodeName))
	if id <= 0 || h.gameData.GetSkill(id) == nil {
		return 0
	}
	return id
}

func (h *Handler) characterSkill(ctx context.Context, characterID int64, skillID int) (int, int, bool) {
	if h.skillOwnership == nil {
		return 0, 0, false
	}
	if learned, err := h.skillOwnership.GetSkill(ctx, characterID, skillID); err == nil && learned != nil {
		if id := h.awakened(ctx, characterID, skillID); id > 0 {
			return learned.Level, id, true
		}
		return learned.Level, skillID, true
	}
	if h.gameData == nil {
		return 0, 0, false
	}
	owned, err := h.skillOwnership.GetAllSkills(ctx, characterID)
	if err != nil {
		return 0, 0, false
	}
	for _, learned := range owned {
		template := h.gameData.GetSkill(learned.SkillID)
		if template == nil {
			continue
		}
		if lower := h.gameData.GetSkill(skillID); isLowerLevel(lower, template) {
			if id := h.awakened(ctx, characterID, skillID); id > 0 {
				return int(lower.Level), id, true
			}
			return int(lower.Level), skillID, true
		}
		if h.talents == nil || !isAwakenedForm(template, skillID) {
			continue
		}
		if h.awakened(ctx, characterID, learned.SkillID) == skillID {
			return learned.Level, skillID, true
		}
	}
	return 0, 0, false
}
