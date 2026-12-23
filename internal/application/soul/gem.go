// Open-sourced by BaoLT

// Soul gem template maths. Every level of a gem is its own TBL_PET_SOUL row and
// the next level is the row with the next id. Dissolving gives back the gem's own
// exp, everything poured in so far and its chips.
package soul

const (
	maxSoulLevel    = 10
	fastDissolveTop = 3
)

func (s *Service) nextLevelSid(sid int) (int, int64, error) {
	current := s.petSoulTemplate(sid)
	if current == nil {
		return 0, 0, ErrSlotEmpty
	}
	next := s.petSoulTemplate(sid + 1)
	if int(current.Level) >= maxSoulLevel || next == nil || next.PropType != current.PropType ||
		next.Color != current.Color || int(next.Level) != int(current.Level)+1 {
		return 0, 0, ErrSoulMaxLevel
	}
	return sid + 1, int64(current.UpExp), nil
}

func (s *Service) dissolveValue(gem SoulSlot) (exp, chip int64) {
	tpl := s.petSoulTemplate(gem.Sid)
	if tpl == nil {
		return gem.Exp, 0
	}
	exp = int64(tpl.Exp) + gem.Exp
	for back := 1; back < int(tpl.Level); back++ {
		lower := s.petSoulTemplate(gem.Sid - back)
		if lower == nil || lower.PropType != tpl.PropType || lower.Color != tpl.Color {
			break
		}
		exp += int64(lower.UpExp)
	}
	return exp, int64(tpl.Chip)
}

func (s *Service) fastDissolves(sid, threshold int) bool {
	tpl := s.petSoulTemplate(sid)
	return tpl != nil && int(tpl.Color) < min(threshold, fastDissolveTop)
}

func (s *Service) sameKind(slots map[int]SoulSlot, sid, except int) bool {
	tpl := s.petSoulTemplate(sid)
	if tpl == nil {
		return false
	}
	for idx, gem := range slots {
		if idx == except {
			continue
		}
		if other := s.petSoulTemplate(gem.Sid); other != nil && other.PropType == tpl.PropType {
			return true
		}
	}
	return false
}
