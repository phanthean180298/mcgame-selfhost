// The order in which a skill with random targets takes the others beside the chosen one. Monsters are taken by place: the back
// row before the front row, each from the middle outwards, right before left. A team of players is taken column by column in the
// order they entered, from the middle outwards, and in each column the place where the character stood when the fight began comes
// before the place of the pet. The places keep their rank when the two change places. Source: the reference folder of Phan
// (Cơ_Chế_Ngẫu_Nhiên), approved on 30 December 2026. It counts for every team with characters, in fights with monsters too.
// The client lights the same order: areaOf in client-web/src/game/battle.ts must stay equal.
package combat

const placesOfSide = BattleGridWidth * 2

func (b *Battle) keepLead(p *Participant) {
	if p == nil || p.EntityType != ParticipantTypeCharacter {
		return
	}
	if b.leads == nil {
		b.leads = make(map[int]bool)
	}
	b.leads[p.Position] = true
}

func (b *Battle) hasTeam(half int) bool {
	for place := range b.leads {
		if place/placesOfSide == half {
			return true
		}
	}
	return false
}

func (b *Battle) randomRank(place int) int {
	half := place / placesOfSide
	if !b.hasTeam(half) {
		return place
	}
	rank := half*placesOfSide + place%BattleGridWidth*2
	if !b.leads[place] {
		rank++
	}
	return rank
}
