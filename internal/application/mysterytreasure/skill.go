// Open-sourced by BaoLT

// Every recipe of levels 1 to 6 is open to everyone, by the owner's decision of 25 December 2026:
// neither a recipe scroll (items 5042 to 5107) nor a skill level is needed. The client is told that
// all recipes are learned at the top skill level, so it lists them all and shows no red labels.
// A scroll is refused and kept. What characters had learned before stays stored and unused.
//
// The panel says the star of a made treasure is random. starWeights is the weight that every row
// of the groups "16-<level>-<group>" has in data.data_tbl_plan (0.6, 0.3 and 0.1 by star); the treasure
// itself is an even draw within the recipe's group.
package mysterytreasure

import (
	"context"
	"math/rand/v2"
	"sort"
	"strconv"

	"mcgame-server/internal/gamedata/models"
)

const (
	recipeScrollFirst = 5042
	recipeScrollLast  = 5107
	maxSkillLevel     = 6
)

var starWeights = map[int]int{1: 60, 2: 30, 3: 10}

func rollBelow(n int) int { return rand.IntN(n) }

func IsRecipeScroll(templateID int) bool {
	return templateID >= recipeScrollFirst && templateID <= recipeScrollLast
}

func (s *Service) LearnRecipeFromItem(_ context.Context, _ int64, templateID int) error {
	if !IsRecipeScroll(templateID) {
		return ErrNoRecipe
	}
	return ErrRecipeKnown
}

func (s *Service) MakeDataWire() map[string]interface{} {
	learned := map[string]interface{}{}
	for id := 1; s.gameData != nil && id <= recipeScrollLast-recipeScrollFirst+1; id++ {
		if s.gameData.MysGetRecipe(id) != nil {
			learned[strconv.Itoa(id)] = float64(id)
		}
	}
	return map[string]interface{}{"learnedRec": learned, "skiLvl": float64(maxSkillLevel), "skiPt": float64(0)}
}

func (s *Service) drawOutput(kind, level int) (*models.MystreTemplate, bool) {
	byStar, total := map[int][]*models.MystreTemplate{}, 0
	for _, row := range s.gameData.MysListMystreByKindLevel(kind, level) {
		if row == nil || starWeights[int(row.Star)] == 0 {
			continue
		}
		star := int(row.Star)
		if len(byStar[star]) == 0 {
			total += starWeights[star]
		}
		byStar[star] = append(byStar[star], row)
	}
	if total == 0 {
		return nil, false
	}
	pick := s.roll(total)
	for star := 1; star <= len(starWeights); star++ {
		rows := byStar[star]
		if len(rows) == 0 {
			continue
		}
		if pick -= starWeights[star]; pick >= 0 {
			continue
		}
		sort.Slice(rows, func(a, b int) bool { return rows[a].ID < rows[b].ID })
		return rows[s.roll(len(rows))], true
	}
	return nil, false
}
