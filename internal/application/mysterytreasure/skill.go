// Open-sourced by BaoLT

// Recipes and the making skill. A recipe scroll (items 5042 to 5107, in the order of the
// recipe table) teaches one recipe. The skill level limits the recipe level, as the red
// labels of the panel show. The points each level needs are the client's own; the points
// one craft gives are not in the data, so craftSkillPoints is a guess.
//
// The panel says the star of a made treasure is random. No odds are in the data, so
// starWeights is a guess; the treasure itself is an even draw within the recipe's group.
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
	craftSkillPoints  = 10
	maxSkillLevel     = 6
)

var (
	skillPointsNeeded = map[int]int{1: 100, 2: 250, 3: 700, 4: 1000, 5: 2000}
	starWeights       = map[int]int{1: 70, 2: 25, 3: 5}
)

func rollBelow(n int) int { return rand.IntN(n) }

func IsRecipeScroll(templateID int) bool {
	return templateID >= recipeScrollFirst && templateID <= recipeScrollLast
}

func (s *Service) LearnRecipeFromItem(ctx context.Context, charID int64, templateID int) error {
	if templateID < recipeScrollFirst || templateID > recipeScrollLast {
		return ErrNoRecipe
	}
	recipeID := templateID - recipeScrollFirst + 1
	if s.gameData == nil || s.gameData.MysGetRecipe(recipeID) == nil {
		return ErrNoRecipe
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	st, err := s.Load(ctx, charID)
	if err != nil {
		return err
	}
	key := strconv.Itoa(recipeID)
	if _, known := st.LearnedRec[key]; known {
		return ErrRecipeKnown
	}
	st.LearnedRec[key] = recipeID
	return s.Save(ctx, charID, st)
}

func (st *MysteryTreasureState) gainSkill(points int) {
	if st.SkilLvl >= maxSkillLevel {
		return
	}
	st.SkiPt += points
	for st.SkilLvl < maxSkillLevel && st.SkiPt >= skillPointsNeeded[st.SkilLvl] {
		st.SkiPt -= skillPointsNeeded[st.SkilLvl]
		st.SkilLvl++
	}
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
