// The form a learned pet skill takes in battle and on the client. A full exclusive suit turns the skill it
// names into ex_sid1, ex_sid2 or ex_sid3 (blue, purple, best colour). A stone turns its skill, or the suit
// form of it, into ex_stone_sid. The client may also ask for a lower level of a learned skill, by the id
// of any form, so a command is traced back to the learned skill first.
package pet

import (
	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"
)

type petSkillPowers struct {
	suitColors map[string]int
	stones     map[int]int
}

func suitSkillForm(skill *models.SkillTemplate, color int) int {
	switch color {
	case 2:
		return int(skill.ExSid1)
	case 3:
		return int(skill.ExSid2)
	case 4:
		return int(skill.ExSid3)
	}
	return 0
}

func (s *Service) skillForm(powers petSkillPowers, skillID int) int {
	skill := s.gameDataManager.GetSkill(skillID)
	if skill == nil {
		return skillID
	}
	stone := powers.stones[skillID]
	strengthened := s.gameDataManager.GetSkill(suitSkillForm(skill, powers.suitColors[skill.CodeName]))
	switch {
	case strengthened == nil && stone > 0:
		return stone
	case strengthened == nil:
		return skillID
	case stone > 0 && int(strengthened.ExStoneSid) > 0:
		return int(strengthened.ExStoneSid)
	}
	return strengthened.GetID()
}

func (s *Service) strengthenedLevels(learned *models.SkillTemplate, powers petSkillPowers) []*models.SkillTemplate {
	levels := []*models.SkillTemplate{learned}
	if powers.suitColors[learned.CodeName] == 0 || int(learned.Level) <= 1 {
		return levels
	}
	for _, skill := range s.gameDataManager.GetAllSkills() {
		if skill != nil && skill.CodeName == learned.CodeName && int(skill.Level) < int(learned.Level) {
			levels = append(levels, skill)
		}
	}
	return levels
}

func (s *Service) syncPetSkillForms(p *domainpet.Pet, powers petSkillPowers) {
	forms := map[int]int{}
	for slot := 1; slot <= domainpet.TotalPetSkillSlots; slot++ {
		learned := s.gameDataManager.GetSkill(petSkillSlotValue(p, slot))
		if learned == nil {
			continue
		}
		for _, skill := range s.strengthenedLevels(learned, powers) {
			if form := s.skillForm(powers, skill.GetID()); form != skill.GetID() {
				forms[skill.GetID()] = form
			}
		}
	}
	p.SetSkillForms(forms)
}

func (s *Service) baseSkill(skillID int) *models.SkillTemplate {
	skill := s.gameDataManager.GetSkill(skillID)
	if skill == nil {
		return nil
	}
	if plain := s.gameDataManager.GetSkill(int(skill.RestoreStoneSid)); plain != nil {
		skill = plain
	}
	if plain := s.gameDataManager.GetSkill(int(skill.RestoreSid)); plain != nil {
		skill = plain
	}
	return skill
}

func (s *Service) UsablePetSkill(p *domainpet.Pet, skillID int) (int, bool) {
	if p == nil || skillID <= 0 {
		return 0, false
	}
	for _, learned := range p.LearnedSkillSlots() {
		if learned.ID == skillID {
			return p.SkillForm(skillID), true
		}
	}
	if s.gameDataManager == nil {
		return 0, false
	}
	asked := s.baseSkill(skillID)
	if asked == nil {
		return 0, false
	}
	for _, slot := range p.LearnedSkillSlots() {
		learned := s.gameDataManager.GetSkill(slot.ID)
		if learned == nil {
			continue
		}
		sameFamily := learned.CodeName != "" && learned.CodeName == asked.CodeName && int(asked.Level) <= int(learned.Level)
		if learned.GetID() == asked.GetID() || sameFamily {
			return p.SkillForm(asked.GetID()), true
		}
	}
	return 0, false
}
