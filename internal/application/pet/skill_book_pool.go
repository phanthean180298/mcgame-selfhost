// Family skill books ("Yếu Quyết Hệ ...") teach one random skill out of the list written in the
// book's own description. Skills of a family the book is not for, or that the pet already knows, are left out of the draw,
// so a book is only spent when it teaches something.

package pet

import (
	"math/rand/v2"
	"slices"
	"strings"

	domainpet "mcgame-server/internal/domain/pet"
	"mcgame-server/internal/gamedata/models"
)

func skillNamesInBook(description string) []string {
	_, list, found := strings.Cut(description, ":")
	if !found {
		return nil
	}
	names := make([]string, 0)
	for _, part := range strings.Split(list, ",") {
		name := strings.ToLower(strings.Join(strings.Fields(part), " "))
		if right, wrong := listedNames[name]; wrong {
			name = right
		}
		if name != "" {
			names = append(names, name)
		}
	}
	return names
}

func lowestSkillsNamed(skills []*models.SkillTemplate, names []string) []*models.SkillTemplate {
	lowest := make(map[string]*models.SkillTemplate, len(names))
	for _, skill := range skills {
		if skill == nil || skill.CreKind == "" {
			continue
		}
		name := strings.ToLower(skill.Name)
		if !slices.Contains(names, name) {
			continue
		}
		if known := lowest[name]; known == nil || isEarlierSkill(skill, known) {
			lowest[name] = skill
		}
	}
	pool := make([]*models.SkillTemplate, 0, len(lowest))
	for _, name := range names {
		if skill := lowest[name]; skill != nil {
			pool = append(pool, skill)
			delete(lowest, name)
		}
	}
	return pool
}

func (s *Service) drawFamilyBookSkill(p *domainpet.Pet, book *models.ItemTemplateTemplate) (*models.SkillTemplate, int) {
	pool := lowestSkillsNamed(s.gameDataManager.GetAllSkills(), skillNamesInBook(book.Description))
	learnable := slices.DeleteFunc(pool, func(skill *models.SkillTemplate) bool {
		family := skillFamily(skill)
		return family > 0 && !bookTeachesClass(book, family)
	})
	if len(learnable) == 0 {
		return nil, PetSkillBookFailureBook
	}
	fresh := slices.DeleteFunc(learnable, func(skill *models.SkillTemplate) bool {
		return s.petHasConflictingSkill(p, skill)
	})
	if len(fresh) == 0 {
		return nil, PetSkillBookFailureLearn
	}
	return fresh[rand.IntN(len(fresh))], 0
}
