// The second pet arena, "Hoang Thú Tranh Hùng": the same fights, limits, groups and awards as the pet arena, but only
// for ordinary pets, those that can be caught on a map. It keeps its own season number, so teams, ranks and daily
// limits never mix with those of the pet arena, and it pays its own points. Which pet is ordinary is checked when a
// team is entered and again in every fight. Its weekly award starts with the numbers of the pet arena and is a table
// of its own on the admin page.
package petarena

import (
	"context"
	"errors"
	"fmt"

	domainchar "mcgame-server/internal/domain/character"
	"mcgame-server/internal/domain/pet"
	"mcgame-server/internal/domain/petarena"
	"mcgame-server/internal/domain/rewardbook"

	"go.uber.org/zap"
)

const (
	WildName   = "Hoang Thú Tranh Hùng"
	wildSeason = 1001
)

var (
	wildAwards = rewardbook.New(rewardbook.Table{
		Key: "wild_arena_week", Group: rewardbook.GroupGoal, Title: WildName + ": điểm thưởng tuần", Shown: true,
		Note:   "Số này là của hạng 200, mỗi hạng cao hơn nhân thêm 1,02.",
		Labels: []string{"Nhóm cấp 1", "Nhóm cấp 2", "Nhóm cấp 3", "Nhóm cấp 4", "Nhóm cấp 5", "Nhóm cấp 6"}, Fields: groupFields,
		Rows: rewardbook.Rows(groupFields, []float64{40}, []float64{60}, []float64{80}, []float64{100}, []float64{120}, []float64{140}),
	})

	ErrNotWild = errors.New("only ordinary pets may enter this arena")
)

type rules struct {
	currency int
	awards   *rewardbook.Book
	isWild   func(templateID int) bool
}

func NewWildService(arenaRepo petarena.Repository, petRepo pet.Repository, isWild func(templateID int) bool, logger *zap.Logger) *Service {
	config := petarena.DefaultArenaConfig()
	config.Season = wildSeason
	return newService(arenaRepo, petRepo, logger, config, rules{currency: domainchar.CurrencyWildArena, awards: wildAwards, isWild: isWild})
}

func (s *Service) Currency() int {
	return s.rules.currency
}

func (s *Service) allows(member *pet.Pet) bool {
	return s.rules.isWild == nil || s.rules.isWild(member.TemplateID)
}

func (s *Service) AllowedPets(ctx context.Context, charID int64) ([]int64, error) {
	pets, err := s.petRepo.FindByCharacterID(ctx, charID)
	if err != nil {
		return nil, fmt.Errorf("pet arena: read pets: %w", err)
	}
	ids := make([]int64, 0, len(pets))
	for _, member := range pets {
		if member != nil && s.allows(member) {
			ids = append(ids, member.ID)
		}
	}
	return ids, nil
}
