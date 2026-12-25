// Looks over the lists of a crowded map: who belongs on the list of each player, and which entries
// and leaves bring the client there. See crowd.go for the rules.
package rtmp

import (
	"cmp"
	"slices"
)

func (sm *SceneManager) crowdMembers(key sceneKey, source CrowdSource) []crowdMember {
	conns := sm.GetSceneConnections(key.channelID, key.mapID, 0)
	members := make([]crowdMember, 0, len(conns))
	for _, conn := range conns {
		id := conn.GetCharacterID()
		if x, y, ok := source.CrowdPlace(id); ok {
			members = append(members, crowdMember{conn: conn, characterID: id, x: x, y: y})
		}
	}
	return members
}

func chooseVisible(viewer crowdMember, members []crowdMember, seen characterSet, relations CrowdRelations, limit int) []crowdChoice {
	choices := make([]crowdChoice, 0, len(members))
	for _, m := range members {
		if m.characterID == viewer.characterID {
			continue
		}
		dx, dy := m.x-viewer.x, m.y-viewer.y
		choice := crowdChoice{characterID: m.characterID, rank: 2, distance: dx*dx + dy*dy}
		if _, known := seen[m.characterID]; known {
			choice.distance /= crowdStayFactor
		}
		if _, ok := relations.Group[m.characterID]; ok {
			choice.rank = 0
		} else if _, ok := relations.Close[m.characterID]; ok {
			choice.rank = 1
		}
		choices = append(choices, choice)
	}
	order := func(a, b crowdChoice) int {
		return cmp.Or(cmp.Compare(a.rank, b.rank), cmp.Compare(a.distance, b.distance), cmp.Compare(a.characterID, b.characterID))
	}
	slices.SortFunc(choices, order)
	friends := 0
	for i := range choices {
		if choices[i].rank != 1 {
			continue
		}
		if friends++; friends > limit/crowdCloseShare {
			choices[i].rank = 2
		}
	}
	slices.SortFunc(choices, order)
	return choices[:min(limit, len(choices))]
}

func (sm *SceneManager) lookOver(key sceneKey) {
	sm.mu.RLock()
	source, limit := sm.crowdSource, sm.crowdLimit
	sm.mu.RUnlock()
	members := sm.crowdMembers(key, source)
	places := make(map[int64]uint32, len(members))
	for _, m := range members {
		places[m.characterID] = m.conn.ID
	}
	complete := len(members)-1 <= limit
	for _, viewer := range members {
		if !sm.lookAround(key, viewer, members, places, source, limit) {
			complete = false
		}
	}
	if !complete {
		return
	}
	sm.mu.Lock()
	defer sm.mu.Unlock()
	if c := sm.crowds[key]; c != nil && len(sm.channels[key.channelID][key.mapID])-1 <= limit {
		c.crowded = false
	}
}

func (sm *SceneManager) lookAround(key sceneKey, viewer crowdMember, members []crowdMember, places map[int64]uint32, source CrowdSource, limit int) bool {
	relations := source.CrowdRelations(viewer.characterID)
	sm.mu.RLock()
	seen := characterSet{}
	if c := sm.crowds[key]; c != nil {
		for id := range c.visible[viewer.conn.ID] {
			seen[id] = struct{}{}
		}
	}
	sm.mu.RUnlock()

	choices := chooseVisible(viewer, members, seen, relations, limit)
	wanted := make(characterSet, len(choices))
	var entering []map[string]any
	var enteringIDs []int64
	missing := 0
	for _, choice := range choices {
		wanted[choice.characterID] = struct{}{}
		if _, known := seen[choice.characterID]; known {
			continue
		}
		missing++
		if len(entering) == crowdNewPerLook {
			continue
		}
		if player := source.CrowdPlayer(choice.characterID); player != nil {
			entering, enteringIDs = append(entering, player), append(enteringIDs, choice.characterID)
		}
	}
	if missing == 0 && len(seen) == len(wanted) {
		return true
	}
	sm.changeVisible(key, viewer.conn, places, wanted, enteringIDs, entering)
	return missing == len(entering)
}

func (sm *SceneManager) changeVisible(key sceneKey, viewer *Connection, places map[int64]uint32, wanted characterSet, enteringIDs []int64, entering []map[string]any) {
	sm.mu.Lock()
	defer sm.mu.Unlock()
	c := sm.crowds[key]
	if c == nil || c.visible[viewer.ID] == nil {
		return
	}
	seen := c.visible[viewer.ID]
	room := sm.crowdLimit - len(enteringIDs)
	for id := range seen {
		here := sm.standsIn(key, places, id)
		_, keep := wanted[id]
		if here && (keep || len(seen) <= room) {
			continue
		}
		delete(seen, id)
		_ = viewer.SendCallback(callbackLeft, id)
	}
	for i, id := range enteringIDs {
		_, known := seen[id]
		if !sm.standsIn(key, places, id) || known || len(seen) >= sm.crowdLimit {
			continue
		}
		seen[id] = struct{}{}
		_ = viewer.SendCallback(callbackEntered, entering[i])
	}
}

func (sm *SceneManager) standsIn(key sceneKey, places map[int64]uint32, id int64) bool {
	conns := sm.channels[key.channelID][key.mapID]
	if connID, ok := places[id]; ok && conns[connID] != nil {
		return true
	}
	for _, conn := range conns {
		if conn.GetCharacterID() == id {
			return true
		}
	}
	return false
}
