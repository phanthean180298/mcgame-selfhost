// The skills a pet is born with. The creature skill table leaves out the main skill of the beasts
// in mainSkills. The client's guide adds it for six of them from a list of its own (spec_skill in
// GameIntroPanel.as), in the slot after the others. For all of them the exclusive gear that only
// this beast can wear strengthens that very skill, and no book teaches it. An evolved beast
// without a list of its own is born with the skills of the beast it comes from. The handbook does not
// name the grown Nấm Điện (1432), so it is tied to Nấm Điện here. The handbook also gives Bạch Hổ Cuồng Nộ
// a fourth skill (7032) that the table does not have.
package pet

import domainpet "mcgame-server/internal/domain/pet"

var mainSkills = map[int][]int{
	1672: {6365},
	1675: {6365},
	2145: {6712},
	2221: {6839},
	2246: {6891},
	2249: {6920},
	2273: {6950},
	2277: {6969},
	2279: {6984},
	2281: {7002},
	2290: {7017, 7032},
	2292: {7038},
}

var grownFrom = map[int]int{1432: 953}

func (s *Service) SeedDefaultSkills(p *domainpet.Pet) {
	if p == nil || s.gameDataManager == nil {
		return
	}
	for i, skillID := range s.defaultSkills(p.TemplateID) {
		if i >= petSkillDefaultOpenSlots {
			return
		}
		setPetSkillSlotValue(p, i+1, skillID)
	}
}

func (s *Service) defaultSkills(templateID int) []int {
	origin := s.evolvedFrom(templateID)
	skills := s.listedSkills(templateID)
	if len(skills) == 0 && origin > 0 {
		skills = s.listedSkills(origin)
	}
	main := mainSkills[templateID]
	if len(main) == 0 {
		main = mainSkills[origin]
	}
	for _, skillID := range main {
		if s.gameDataManager.GetSkill(skillID) != nil {
			skills = append(skills, skillID)
		}
	}
	return skills
}

func (s *Service) listedSkills(templateID int) []int {
	skills, seen := []int{}, map[int]bool{}
	for _, entry := range s.gameDataManager.GetCreatureSkills(templateID) {
		skillID := int(entry.Sid)
		if skillID <= 0 || seen[skillID] {
			continue
		}
		seen[skillID] = true
		skills = append(skills, skillID)
	}
	return skills
}

func (s *Service) evolvedFrom(templateID int) int {
	for _, entry := range s.gameDataManager.GetAllCreatureHandbooks() {
		if entry.EvolutionID > 0 && int(entry.EvolutionID) == templateID {
			return int(entry.RelateID)
		}
	}
	return grownFrom[templateID]
}
