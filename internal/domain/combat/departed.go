// Fighters who left a battle that goes on without them: a character and the pets that went with it.
package combat

type Departed struct {
	Character *Participant
	Pets      []*Participant
}

func (b *Battle) mateStands(actor *Participant) bool {
	if actor.EntityType != ParticipantTypeCharacter {
		return false
	}
	b.mu.RLock()
	defer b.mu.RUnlock()
	for _, p := range b.Participants {
		if p != actor && p.Side == actor.Side && p.EntityType == ParticipantTypeCharacter && p.IsAlive {
			return true
		}
	}
	return false
}

func (b *Battle) depart(actor *Participant) []*Participant {
	b.mu.Lock()
	defer b.mu.Unlock()
	staying, pets := make([]*Participant, 0, len(b.Participants)), []*Participant{}
	for _, p := range b.Participants {
		switch {
		case p == actor:
		case p.EntityType == ParticipantTypePet && p.OwnerID == actor.EntityID:
			pets = append(pets, p)
		default:
			staying = append(staying, p)
		}
	}
	b.Participants = staying
	b.departed = append(b.departed, Departed{Character: actor, Pets: pets})
	return pets
}

func (b *Battle) TakeDeparted() []Departed {
	b.mu.Lock()
	defer b.mu.Unlock()
	gone := b.departed
	b.departed = nil
	return gone
}
