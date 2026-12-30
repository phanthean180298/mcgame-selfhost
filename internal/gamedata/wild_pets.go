// An ordinary pet is a creature that can be caught and stands on a map. Divine beasts have the class 10 and can never
// be caught; creatures that can be caught but stand on no map come only from bags and events, so they are not ordinary.
package gamedata

const divineClass = 10

func (m *Manager) IsWildPet(templateID int) bool {
	creature := m.cache.GetCreature(templateID)
	if creature == nil || creature.Catchable <= 0 || int(creature.ClassIds) == divineClass {
		return false
	}
	for _, place := range m.cache.GetAllMapCreatures() {
		if int(place.Cid) == templateID {
			return true
		}
	}
	return false
}
