// Open-sourced by BaoLT

// The counters of the achievements, told about caught pets.
package combat

type Tally interface {
	Count(characterID int64, kind string, subject, n int64)
}

func (s *Service) SetTally(tally Tally) {
	s.tally = tally
}
