// Crowded maps. Below the limit everybody on a map receives everything about everybody, as always.
// Above it each player keeps a list of at most that many others: the group first, then friends and
// guild (at most half of the list), then whoever stands nearest. Messages about one player go only
// to those who have that player on their list. The lists are looked over every crowdLookEvery, with
// a few changes at a time, and each change is told to the client as a leave or an entry.
//
// A map stays "crowded" after people leave until every list is complete again. The list of a viewer
// and the messages that change it are sent under the lock, so an entry can never overtake a leave.
package rtmp

import (
	"context"
	"slices"
	"time"
)

const (
	crowdLookEvery  = 2 * time.Second
	crowdNewPerLook = 8
	crowdCloseShare = 2
	crowdStayFactor = 2
)

const (
	callbackEntered = "onScenePlayerEntered"
	callbackLeft    = "onCharLeaveScene"
	callbackWalked  = "onCR"
)

var aboutOnePlayer = map[string]bool{
	callbackWalked: true, "onCharTeleport": true, "onSetCharState": true, "onSetRes": true,
	"onBeginFlying": true, "onStopFlying": true, "onWingOn": true, "onWingOff": true,
	"onFlyerOn": true, "updateScenePmLevel": true,
}

type CrowdRelations struct {
	Group map[int64]struct{}
	Close map[int64]struct{}
}

type CrowdSource interface {
	CrowdPlace(characterID int64) (x, y int, ok bool)
	CrowdRelations(characterID int64) CrowdRelations
	CrowdPlayer(characterID int64) map[string]any
}

type sceneKey struct{ channelID, mapID int }

type characterSet map[int64]struct{}

type crowd struct {
	visible map[uint32]characterSet
	crowded bool
}

type crowdMember struct {
	conn        *Connection
	characterID int64
	x, y        int
}

type crowdChoice struct {
	characterID int64
	rank        int
	distance    int
}

func (sm *SceneManager) LimitCrowds(limit int, source CrowdSource) {
	sm.mu.Lock()
	defer sm.mu.Unlock()
	sm.crowdLimit, sm.crowdSource = limit, source
}

func (sm *SceneManager) WatchCrowds(ctx context.Context) {
	ticker := time.NewTicker(crowdLookEvery)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			for _, key := range sm.crowdedScenes() {
				sm.lookOver(key)
			}
		}
	}
}

func (sm *SceneManager) limitsCrowds() bool { return sm.crowdLimit > 0 && sm.crowdSource != nil }

func (sm *SceneManager) joinCrowd(channelID, mapID int, connID uint32) {
	if !sm.limitsCrowds() {
		return
	}
	key := sceneKey{channelID, mapID}
	c := sm.crowds[key]
	if c == nil {
		c = &crowd{visible: map[uint32]characterSet{}}
		sm.crowds[key] = c
	}
	c.visible[connID] = characterSet{}
	c.crowded = c.crowded || len(sm.channels[channelID][mapID])-1 > sm.crowdLimit
}

func (sm *SceneManager) leaveCrowd(channelID, mapID int, connID uint32) {
	key := sceneKey{channelID, mapID}
	c := sm.crowds[key]
	if c == nil {
		return
	}
	delete(c.visible, connID)
	if len(c.visible) == 0 {
		delete(sm.crowds, key)
	}
}

func (sm *SceneManager) crowdedScenes() []sceneKey {
	sm.mu.RLock()
	defer sm.mu.RUnlock()
	var keys []sceneKey
	for key, c := range sm.crowds {
		if c.crowded {
			keys = append(keys, key)
		}
	}
	return keys
}

func (sm *SceneManager) receivers(channelID, mapID int, excludeConnID uint32, callback string, args []any) []*Connection {
	everyone := sm.GetSceneConnections(channelID, mapID, excludeConnID)
	key := sceneKey{channelID, mapID}
	switch {
	case len(args) == 0:
		return everyone
	case callback == callbackLeft:
		id, _ := args[0].(int64)
		return sm.forget(key, everyone, id)
	case excludeConnID == 0 || (callback != callbackEntered && !aboutOnePlayer[callback]):
		return everyone
	}
	sm.mu.RLock()
	subject := sm.channels[channelID][mapID][excludeConnID]
	sm.mu.RUnlock()
	if subject == nil {
		return everyone
	}
	if callback == callbackEntered {
		return sm.meet(key, everyone, subject.GetCharacterID())
	}
	ids := []int64{subject.GetCharacterID()}
	if callback == callbackWalked {
		ids = append(ids, followersOf(args[0])...)
	}
	return sm.watching(key, everyone, ids)
}

func (sm *SceneManager) meet(key sceneKey, everyone []*Connection, id int64) []*Connection {
	sm.mu.Lock()
	defer sm.mu.Unlock()
	c := sm.crowds[key]
	if c == nil {
		return everyone
	}
	result := make([]*Connection, 0, len(everyone))
	for _, conn := range everyone {
		seen := c.visible[conn.ID]
		_, known := seen[id]
		if !known && seen != nil && len(seen) < sm.crowdLimit {
			seen[id] = struct{}{}
			known = true
		}
		if known || !c.crowded {
			result = append(result, conn)
		}
	}
	return result
}

func (sm *SceneManager) forget(key sceneKey, everyone []*Connection, id int64) []*Connection {
	sm.mu.Lock()
	defer sm.mu.Unlock()
	c := sm.crowds[key]
	if c == nil {
		return everyone
	}
	result := make([]*Connection, 0, len(everyone))
	for _, conn := range everyone {
		_, known := c.visible[conn.ID][id]
		delete(c.visible[conn.ID], id)
		if known || !c.crowded {
			result = append(result, conn)
		}
	}
	return result
}

func (sm *SceneManager) watching(key sceneKey, everyone []*Connection, ids []int64) []*Connection {
	sm.mu.RLock()
	defer sm.mu.RUnlock()
	c := sm.crowds[key]
	if c == nil || !c.crowded {
		return everyone
	}
	result := make([]*Connection, 0, 2*sm.crowdLimit)
	for _, conn := range everyone {
		seen := c.visible[conn.ID]
		if slices.ContainsFunc(ids, func(id int64) bool { _, ok := seen[id]; return ok }) {
			result = append(result, conn)
		}
	}
	return result
}

func followersOf(walk any) []int64 {
	payload, _ := walk.(map[string]any)
	list, _ := payload["mList"].(map[string]any)
	next, _ := list["head"].(map[string]any)
	var ids []int64
	for next != nil {
		if id, ok := next["obj"].(int64); ok {
			ids = append(ids, id)
		}
		next, _ = next["next"].(map[string]any)
	}
	return ids
}

// VisibleCharacters starts the list of a player who asks who is on the map. crowded tells whether
// the answer was cut, so the caller knows that DescribeInCrowd is the cheaper way to describe them.
func (sm *SceneManager) VisibleCharacters(channelID, mapID int, conn *Connection, selfID int64) (ids map[int64]struct{}, crowded bool) {
	key := sceneKey{channelID, mapID}
	sm.mu.RLock()
	c, source, limit := sm.crowds[key], sm.crowdSource, sm.crowdLimit
	crowded = c != nil && c.crowded
	sm.mu.RUnlock()

	chosen := sm.GetSceneCharacterIDs(channelID, mapID)
	delete(chosen, selfID)
	if crowded {
		members := sm.crowdMembers(key, source)
		x, y, _ := source.CrowdPlace(selfID)
		choices := chooseVisible(crowdMember{characterID: selfID, x: x, y: y}, members, nil, source.CrowdRelations(selfID), limit)
		chosen = make(map[int64]struct{}, len(choices))
		for _, choice := range choices {
			chosen[choice.characterID] = struct{}{}
		}
	}
	sm.mu.Lock()
	defer sm.mu.Unlock()
	if c := sm.crowds[key]; c != nil && c.visible[conn.ID] != nil {
		seen := make(characterSet, len(chosen))
		for id := range chosen {
			seen[id] = struct{}{}
		}
		c.visible[conn.ID] = seen
	}
	return chosen, crowded
}

func (sm *SceneManager) DescribeInCrowd(characterID int64) map[string]any {
	sm.mu.RLock()
	source := sm.crowdSource
	sm.mu.RUnlock()
	if source == nil {
		return nil
	}
	return source.CrowdPlayer(characterID)
}
