// Open-sourced by BaoLT

// Counts used items for the achievements: every item by its template, food and medicine also by their kind.
package item

import "mcgame-server/internal/gamedata/models"

const (
	medicineType = 501
	foodType     = 502
)

type Tally interface {
	Count(characterID int64, kind string, subject, n int64)
}

func (s *Service) SetTally(tally Tally) {
	s.tally = tally
}

func (s *Service) countUse(characterID int64, template *models.ItemTemplateTemplate, count int) {
	if s.tally == nil || template == nil || count <= 0 {
		return
	}
	s.tally.Count(characterID, "use", template.ID, int64(count))
	switch int(template.Type) {
	case medicineType:
		s.tally.Count(characterID, "drug", template.ID, int64(count))
	case foodType:
		s.tally.Count(characterID, "food", template.ID, int64(count))
	}
}
