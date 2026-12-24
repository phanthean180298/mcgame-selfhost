// Open-sourced by BaoLT

// Odds of recipe draws as the dress panel prints them. A free draw is always purple. A gold draw is purple
// in 51.6 percent and orange in 48.4 percent of the cases; three recipes traded for one give purple in
// 58.74 percent and orange in 41.26 percent. Inside a colour every recipe is equally likely.
package dress

import "mcgame-server/internal/gamedata/models"

const (
	recipePurple             = 3
	recipeOrange             = 4
	drawScale                = 10000
	goldPurplePerTenThousand = 5160
	swapPurplePerTenThousand = 5874
)

func ofColor(pool []*models.RecipeTemplate, color int) []*models.RecipeTemplate {
	picked := make([]*models.RecipeTemplate, 0, len(pool))
	for _, recipe := range pool {
		if int(recipe.Color) == color {
			picked = append(picked, recipe)
		}
	}
	if len(picked) == 0 {
		return pool
	}
	return picked
}

func (s *Service) rollIndex(n int) int {
	s.rngMu.Lock()
	defer s.rngMu.Unlock()
	return s.rng.Intn(n)
}

func (s *Service) rollOne(pool []*models.RecipeTemplate) RecipeDrop {
	if len(pool) == 0 {
		return RecipeDrop{}
	}
	return RecipeDrop{RecipeID: pool[s.rollIndex(len(pool))].ID, Num: 1}
}

func (s *Service) rollColored(pool []*models.RecipeTemplate, purple int) RecipeDrop {
	color := recipeOrange
	if s.rollIndex(drawScale) < purple {
		color = recipePurple
	}
	return s.rollOne(ofColor(pool, color))
}

func (s *Service) rollMany(pool []*models.RecipeTemplate, n, purple int) []RecipeDrop {
	drops := make([]RecipeDrop, 0, n)
	for range n {
		drops = append(drops, s.rollColored(pool, purple))
	}
	return drops
}
