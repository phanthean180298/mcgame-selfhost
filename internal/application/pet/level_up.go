// Experience for a pet. The client's skill book page says that every level gained raises one random
// learned skill by a level: the draw is over all learned skills, and one already at level 3 stays there.
package pet

import (
	"context"
	"math/rand/v2"

	domainpet "mcgame-server/internal/domain/pet"
)

func (s *Service) GrowPet(ctx context.Context, p *domainpet.Pet, amount int64) bool {
	if p == nil {
		return false
	}
	level, hp, mp := p.Level, p.CurrentHP, p.CurrentMP
	if !p.GainExperience(amount) {
		return false
	}
	p.CurrentHP, p.CurrentMP = hp, mp
	for ; level < p.Level; level++ {
		s.raiseRandomSkill(p)
	}
	s.enrichPet(ctx, p)
	return true
}

func (s *Service) raiseRandomSkill(p *domainpet.Pet) {
	learned := p.LearnedSkillSlots()
	if s.gameDataManager == nil || len(learned) == 0 {
		return
	}
	drawn := learned[rand.IntN(len(learned))]
	current := s.gameDataManager.GetSkill(drawn.ID)
	if current == nil || int(current.Level) >= petSkillMaxLevel {
		return
	}
	next := nextSkillLevel(current, s.gameDataManager.GetSkill(drawn.ID+1), s.gameDataManager.GetAllSkills())
	if next != nil {
		setPetSkillSlotValue(p, drawn.Slot, next.GetID())
	}
}
