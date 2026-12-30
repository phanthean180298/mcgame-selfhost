// Open-sourced by BaoLT

// Where a player may attack another one, after the original client: maps with a PK value above zero
// force PVP whatever the target's setting is, and the safe rectangle of a map ("x1,y1-x2,y2") forbids it.
// On the map of an event with a battlefield only those the event allows may be attacked.
// The client sends the attack from anywhere on the screen, so the distance is one screen.
package pk

import (
	"fmt"

	combatdomain "mcgame-server/internal/domain/combat"
	"mcgame-server/internal/gamedata/models"
)

const (
	pvpStartMaxDistance = 1000
)

type Maps interface {
	GetMap(id int) *models.MapTemplate
}

type Battlefield interface {
	MayAttack(attacker, target int64) bool
	Beaten(winner, loser int64)
}

type battlefieldRule struct {
	Battlefield
	refusal string
}

func (h *Handler) SetBattlefield(mapID int, battlefield Battlefield, refusal string) {
	if h.battlefields == nil {
		h.battlefields = map[int]battlefieldRule{}
	}
	h.battlefields[mapID] = battlefieldRule{battlefield, refusal}
}

func (h *Handler) battlefieldRefusal(mapID int, attackerID, targetID int64) (string, bool) {
	rule, known := h.battlefields[mapID]
	return rule.refusal, known && !rule.MayAttack(attackerID, targetID)
}

func (h *Handler) countBattlefield(battle *combatdomain.Battle, mapID int, attackerID, targetID int64) {
	rule, known := h.battlefields[mapID]
	if !known {
		return
	}
	battle.OnEnded = func(winner combatdomain.Side) {
		if winner == combatdomain.SidePlayer {
			rule.Beaten(attackerID, targetID)
			return
		}
		rule.Beaten(targetID, attackerID)
	}
}

func (h *Handler) SetMaps(maps Maps) {
	h.maps = maps
}

func (h *Handler) pvpMap(mapID int) (forced bool, safeArea string) {
	if h.maps == nil {
		return false, ""
	}
	template := h.maps.GetMap(mapID)
	if template == nil {
		return false, ""
	}
	return template.Pk > 0, template.SArea
}

func insideSafeArea(area string, x, y int) bool {
	var left, top, right, bottom int
	if _, err := fmt.Sscanf(area, "%d,%d-%d,%d", &left, &top, &right, &bottom); err != nil {
		return false
	}
	return x >= left && x <= right && y >= top && y <= bottom
}

func nearEnough(x1, y1, x2, y2 int) bool {
	dx, dy := x2-x1, y2-y1
	return dx*dx+dy*dy <= pvpStartMaxDistance*pvpStartMaxDistance
}
