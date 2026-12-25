// Recipe books of cooking and medicine. A book teaches the recipe that carries its name. Six books
// have another name than their recipe in the original data; those are matched by the dish the recipe
// makes. Book 2716 is matched by elimination: recipe 5305 was the only one of its kind left.
package skill

import (
	"context"

	domainskill "mcgame-server/internal/domain/skill"
	"mcgame-server/internal/gamedata/models"
)

var recipeByRenamedBook = map[int]int{
	2641: 5207,
	2689: 5304,
	2705: 5303,
	2711: 5307,
	2712: 5308,
	2716: 5305,
}

func (s *Service) LearnRecipeSkillByBook(ctx context.Context, charID int64, bookID int, bookName string) (*domainskill.CharacterSkill, *models.SkillTemplate, error) {
	if recipe := s.skillTemplate(recipeByRenamedBook[bookID]); recipe != nil {
		return s.learnRecipe(ctx, charID, recipe)
	}
	return s.LearnRecipeSkillByFormulaName(ctx, charID, bookName)
}
