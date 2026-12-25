// Skill books teach their skill once, to the right class, at the level of the skill.
package skill

import (
	"context"
	"errors"
	"testing"

	domainchar "mcgame-server/internal/domain/character"
	pkgerrors "mcgame-server/pkg/errors"
)

func TestSkillBookTeachesOnce(t *testing.T) {
	char := &domainchar.Character{ID: 1, ClassID: 1, Level: 10}
	service := newNormalSkillTestService(t, char, newLifeSkillTestRepo())
	learned, err := service.LearnSkillByBook(context.Background(), char.ID, 46)
	if err != nil || learned.SkillID != 1086 {
		t.Fatalf("learned = %+v, error = %v", learned, err)
	}
	if _, err := service.LearnSkillByBook(context.Background(), char.ID, 46); !errors.Is(err, ErrSkillAlreadyLearned) {
		t.Fatalf("second book: error = %v", err)
	}
}

func TestSkillBookRefusals(t *testing.T) {
	cases := map[string]struct {
		char domainchar.Character
		book int
		want error
	}{
		"other class":  {domainchar.Character{ID: 1, ClassID: 2, Level: 10}, 46, pkgerrors.ErrInvalidInput},
		"unknown book": {domainchar.Character{ID: 1, ClassID: 1, Level: 10}, 9999, pkgerrors.ErrNotFound},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			service := newNormalSkillTestService(t, &c.char, newLifeSkillTestRepo())
			if _, err := service.LearnSkillByBook(context.Background(), 1, c.book); !pkgerrors.Is(err, c.want) {
				t.Fatalf("error = %v, want %v", err, c.want)
			}
		})
	}
}

func TestEverySkillHasOneBook(t *testing.T) {
	seen := map[int]int{}
	for book, skillID := range skillByBook {
		if other, ok := seen[skillID]; ok {
			t.Errorf("books %d and %d teach skill %d", book, other, skillID)
		}
		seen[skillID] = book
	}
	if len(skillByBook) != 68 {
		t.Errorf("books = %d, want 68", len(skillByBook))
	}
}
