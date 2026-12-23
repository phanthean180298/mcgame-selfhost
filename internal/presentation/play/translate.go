// Turns the callbacks of the existing game handlers into events of this protocol. A callback that
// has no entry here is dropped, so nothing of the old protocol reaches a browser by accident.
package play

import (
	"encoding/json"
	"fmt"
	"regexp"
	"strconv"
	"strings"

	"mcgame-server/internal/domain/combat"
	"mcgame-server/internal/infrastructure/rtmp"
)

type event struct {
	name string
	data any
}

type view struct {
	maps       func(mapID int) MapInfo
	selfID     string
	self       Actor
	mapID      int
	entering   bool
	characters []CharacterSummary
	ready      bool
	alive      bool
	selfStale  bool
	bagStale   bool
	unfinished bool
	findBattle func(characterID string) *combat.Battle
	battle     *combat.Battle
	seen       int
	hp         map[int]int
}

var markup = regexp.MustCompile(`<[^>]*>`)

func (v *view) translate(method string, args []any) []event {
	first := argument(args, 0)
	switch method {
	case "onIcl":
		v.characters = summaries(first)
	case "onSceneLogin":
		v.mapID, v.entering = integer(first), true
	case "onCreateCharactor":
		v.self = actor(object(first))
	case "onSceneEnter":
		v.mapID, v.entering = integer(first), true
		v.self.X, v.self.Y = integer(argument(args, 1)), integer(argument(args, 2))
	case "onCreateChars":
		return v.entered(first)
	case "onScenePlayerEntered":
		if joined := actor(object(first)); joined.ID != v.selfID {
			return []event{{"world.actor_joined", ActorJoined{Actor: joined}}}
		}
	case "onCharLeaveScene":
		return []event{{"world.actor_left", ActorLeft{ActorID: text(first)}}}
	case "onCR":
		return moved(object(first))
	case "onCharTeleport":
		o := object(first)
		return []event{{"world.actor_moved", ActorMoved{ActorID: text(o["cid"]), X: integer(o["posX"]), Y: integer(o["posY"]), Instant: true}}}
	case "onSay":
		return said(object(first))
	case "onBattleStart":
		return v.battleStarted(v.findBattle(v.selfID), false)
	case "onBattlePlayList":
		return v.battleRound()
	case "onUPP", "onAddExp", "onAddMoney", "onPlayerLevelUp":
		v.selfStale = true
	case "onAddCharactorSlot", "onDelCharactorSlot", "onUpChaSlotStackNum", "onMoveItem":
		v.bagStale = true
	case "itemMultitoSel":
		v.unfinished = true
	case "onMidNote", "onSystemMidMsgOrNote", "onRedMsg", "onBlueMsg":
		if plain := strings.TrimSpace(markup.ReplaceAllString(text(first), "")); plain != "" {
			return []event{{"notice", Notice{Text: plain}}}
		}
	case "onKickChar":
		reason := EndedRemoved
		switch int64(integer(first)) {
		case 1:
			reason = EndedElsewhere
		case rtmp.KickedPlayTime:
			reason = EndedPlayTime
		}
		return []event{{"session.ended", SessionEnded{Reason: reason}}}
	case "onStatus":
		if text(object(first)["description"]) == "Server is shutting down" {
			return []event{{"session.ended", SessionEnded{Reason: EndedShutdown}}}
		}
	}
	return nil
}

func (v *view) entered(list any) []event {
	if !v.entering {
		return nil
	}
	v.entering = false
	others := []Actor{}
	for _, entry := range objects(list) {
		if other := actor(entry); other.ID != v.selfID {
			others = append(others, other)
		}
	}
	return []event{{"world.entered", WorldEntered{Map: v.maps(v.mapID), Self: v.self, Others: others}}}
}

func moved(o map[string]any) []event {
	leader := ActorMoved{ActorID: text(o["id"]), X: integer(o["x"]), Y: integer(o["y"])}
	events := []event{{"world.actor_moved", leader}}
	member := object(object(o["mList"])["head"])
	for range maxFollowers {
		if member == nil {
			break
		}
		if id := text(member["obj"]); id != "" && id != leader.ActorID {
			events = append(events, event{"world.actor_moved", ActorMoved{ActorID: id, X: leader.X, Y: leader.Y}})
		}
		member = object(member["next"])
	}
	return events
}

const maxFollowers = 10

func summaries(list any) []CharacterSummary {
	result := []CharacterSummary{}
	for _, o := range objects(list) {
		a := actor(o)
		result = append(result, CharacterSummary{ID: a.ID, Name: a.Name, Level: a.Level, Profession: a.Profession, Body: a.Body})
	}
	return result
}

func actor(o map[string]any) Actor {
	return Actor{
		ID: text(o["id"]), Name: text(o["name"]), Level: integer(o["level"]), Profession: integer(o["classId"]),
		Body: bodyName(integer(o["gender"])), X: integer(o["posX"]), Y: integer(o["posY"]),
	}
}

func bodyName(gender int) string {
	if gender == 1 {
		return BodyFemale
	}
	return BodyMale
}

func argument(args []any, index int) any {
	if index < len(args) {
		return args[index]
	}
	return nil
}

func object(value any) map[string]any {
	o, _ := value.(map[string]any)
	return o
}

func objects(value any) []map[string]any {
	switch list := value.(type) {
	case []map[string]any:
		return list
	case map[string]any:
		result := make([]map[string]any, 0, len(list))
		for _, entry := range list {
			if o := object(entry); o != nil {
				result = append(result, o)
			}
		}
		return result
	default:
		return nil
	}
}

func text(value any) string {
	switch v := value.(type) {
	case nil:
		return ""
	case string:
		return v
	case float64:
		return strconv.FormatFloat(v, 'f', -1, 64)
	case json.Number:
		return v.String()
	default:
		return fmt.Sprint(v)
	}
}

func integer(value any) int {
	number, err := strconv.ParseFloat(text(value), 64)
	if err != nil {
		return 0
	}
	return int(number)
}
